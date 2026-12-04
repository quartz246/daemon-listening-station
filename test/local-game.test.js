// The browser game host deploy/pages/local.js (spec: .kiro/specs/daemon-pages/, requirements 5 to 10, 13 and 20).
// Loads the host in Node with stand-ins for window, sessionStorage and fetch, beside a copy of server/mystery.js
// (as in the built site), and plays 200 whole games through its message interface with a scripted detective.
import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

process.env.MYSTERY_AI = 'test';                 // the server's AI layer with no model: its offline fallbacks
const AI = await import('../server/mystery-ai.js');
const SERVER_PERSONAS = AI.PERSONAS;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'daemon-local-'));
fs.copyFileSync(path.join(ROOT, 'deploy', 'pages', 'local.js'), path.join(TMP, 'local.js'));
fs.copyFileSync(path.join(ROOT, 'server', 'mystery.js'), path.join(TMP, 'mystery.js'));

class Store {                       // a sessionStorage stand-in
  constructor(m) { this.m = new Map(m); }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}
const fetched = [], sockets = [];
const saved = { window: globalThis.window, sessionStorage: globalThis.sessionStorage, fetch: globalThis.fetch, WebSocket: globalThis.WebSocket };
globalThis.window = {};
globalThis.sessionStorage = new Store();
globalThis.fetch = async (u) => { fetched.push(String(u)); return { ok: false, json: async () => null }; };
globalThis.WebSocket = class { constructor(u) { sockets.push(u); throw new Error('no websocket on the static page'); } };
const L = await import(pathToFileURL(path.join(TMP, 'local.js')).href);
const browserLocal = globalThis.window.DaemonLocal;
Object.assign(globalThis, saved);
for (const k of Object.keys(saved)) if (saved[k] === undefined) delete globalThis[k];
test.after(() => fs.rmSync(TMP, { recursive: true, force: true }));

const { Mystery } = await import(pathToFileURL(path.join(TMP, 'mystery.js')).href);
const TYPES = new Set(['hello', 'started', 'night', 'morning', 'state', 'answer', 'accused', 'end', 'error', 'resumed', 'resume-failed', 'pong']);
const PUBLIC = ['night', 'phase', 'result', 'alive', 'questionsLeft', 'notes', 'watch', 'tricks', 'deaths'];
const pub = (o) => JSON.stringify(PUBLIC.map((k) => o[k]));
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// open a socket and collect its messages; returns { sock, next(type) }
function open(host) {
  const sock = host(), got = [];
  let wake = null;
  sock.onmessage = (e) => { got.push(JSON.parse(e.data)); if (wake) wake(); };
  const next = async (type) => { for (;;) { const i = got.findIndex((m) => m.type === type); if (i >= 0) return got.splice(i, 1)[0]; await new Promise((r) => (wake = r)); } };
  return { sock, got, next, opened: new Promise((r) => (sock.onopen = r)) };
}

// resume this game from a copy of the storage in a fresh host, as a reload of the page would
async function reloadState(storage, gid) {
  const c = open(L.createLocal({ storage: new Store(storage.m), delay: 0 }));
  await c.opened; await c.next('hello');
  c.sock.send(JSON.stringify({ type: 'resume', gid }));
  for (;;) { await new Promise((r) => setTimeout(r, 0)); const m = c.got.find((x) => x.type === 'resumed' || x.type === 'resume-failed'); if (m) return m; }
}

test('in the browser the host sets window.DaemonLocal and asks only for lines.json and voices.json (R5, R7, R23)', () => {
  assert.strictEqual(typeof browserLocal, 'function');
  assert.deepStrictEqual(fetched, ['lines.json', 'voices.json']);
  assert.deepStrictEqual(sockets, []);
});

test('hello matches the server: voices false with no voices.json, the same personas (R6, R8)', async () => {
  const c = open(L.createLocal({ delay: 0 }));
  await c.opened;
  const h = await c.next('hello');
  assert.strictEqual(h.voices, false);
  assert.deepStrictEqual(h.personas, SERVER_PERSONAS);
  for (const k of ['minds', 'sees', 'hours', 'rules', 'unlock']) assert.ok(h[k], k);
  c.sock.send('{"type":"ping"}');
  assert.ok(await c.next('pong'));
});

test('200 whole games through the message interface (R6, R8, R9, R10, R13, R20)', async () => {
  const results = { won: 0, lost: 0 };
  for (let seed = 1; seed <= 200; seed++) {
    const storage = new Store(), drng = mulberry(seed * 7919);
    const host = L.createLocal({ storage, delay: 0, rng: mulberry(seed) });
    const sock = host();
    const checks = [];
    let gid = null, morning = null, ended = null, count = 0, fail = null;
    const done = new Promise((resolve) => {
      sock.onmessage = (e) => {
        try {
          const m = JSON.parse(e.data);
          count++;
          assert.ok(TYPES.has(m.type), 'unknown message ' + m.type);
          assert.notStrictEqual(m.type, 'error', 'error: ' + m.text);
          for (const k of Object.keys(m)) assert.doesNotMatch(k, /^voice$|Voice$/, `${m.type} carries a voice id ${k} (R8)`);
          assert.ok(count < 3000, 'game did not end');
          const g = gid && host.peek(gid);
          if (g && g.phase !== 'over') {
            const want = pub(g.publicState());
            checks.push(reloadState(storage, gid).then((r) => { assert.strictEqual(r.type, 'resumed', 'resume failed'); assert.strictEqual(pub(r), want, 'resume changed the public state'); }));
          }
          if (m.type === 'started') gid = m.gid;
          else if (m.type === 'morning') { morning = { asks: 0, watched: false, accused: false }; assert.ok(typeof m.taunt === 'string' && m.taunt.length); }
          else if (m.type === 'answer') {
            const g2 = host.peek(gid);
            if (m.witness !== g2.killer) assert.deepStrictEqual(m.saw, g2.trueSight(m.witness, m.hour, m.night), 'an innocent recording is not the truth');
            assert.strictEqual(m.line, L.factsLine(m), 'with no bank the line is the offline fallback (R13)');
            assert.strictEqual(m.provider, undefined);
          } else if (m.type === 'end') { ended = m; resolve(); return; }
          else if (m.type === 'state' && m.phase === 'morning' && morning) {
            const g2 = host.peek(gid);
            const pickAlive = () => m.alive[Math.floor(drng() * m.alive.length)];
            if (morning.asks < 3 && m.questionsLeft > 0) { morning.asks++; sock.send(JSON.stringify({ type: 'ask', witness: pickAlive(), night: 1 + Math.floor(drng() * m.night) })); }
            else if (!morning.watched) { morning.watched = true; sock.send(JSON.stringify({ type: 'watch', mind: pickAlive() })); }
            else if (!morning.accused && drng() < 0.3) { morning.accused = true; sock.send(JSON.stringify({ type: 'accuse', mind: drng() < 0.5 ? g2.killer : pickAlive() })); }
            else sock.send('{"type":"sleep"}');
          }
        } catch (err) { fail = fail || err; resolve(); }
      };
      sock.onopen = () => sock.send('{"type":"start"}');
    });
    await done;
    if (fail) throw new Error(`seed ${seed}: ${fail.message}`);
    await Promise.all(checks);
    assert.ok(ended && (ended.result === 'won' || ended.result === 'lost'), `seed ${seed}: no result`);
    assert.strictEqual(typeof ended.itWords, 'string');
    results[ended.result]++;
    // every night's plan was legal and the engine's best (or its fallback)
    for (const n of ended.nights) assert.ok(n.plan.why === "the engine's best-ranked plan" || n.plan.fallback, `seed ${seed}: plan ${JSON.stringify(n.plan)}`);
    // the game is over: storage is cleared, and a reload cannot resume it
    assert.strictEqual(storage.getItem('daemon-local-' + gid), null);
    assert.strictEqual((await reloadState(storage, gid)).type, 'resume-failed');
  }
  assert.ok(results.won > 0 && results.lost > 0, JSON.stringify(results));
});

test("IT's plan is the engine's best-ranked option with an hour from HOURS (R10)", async () => {
  for (let seed = 1; seed <= 30; seed++) {
    const host = L.createLocal({ delay: 0, rng: mulberry(1000 + seed) });
    const c = open(host);
    await c.opened; c.sock.send('{"type":"start"}');
    const { gid } = await c.next('started');
    await c.next('morning');
    const g = host.peek(gid), plan = g.nights[0].plan;
    // rebuild night 1's dusk and rank its options the same way, with the same random numbers
    const r = mulberry(1000 + seed);
    for (let i = 0; i < 8; i++) r();          // the host draws the game id (8 numbers) before the game
    const replay = new Mystery({ rng: r });
    assert.strictEqual(replay.killer, g.killer);
    const best = replay.planOptions()[0].plan;
    assert.deepStrictEqual([plan.victim, plan.mask, plan.blind, plan.puppet], [best.victim, best.mask, best.blind ?? null, !!best.puppet]);
    assert.ok([1, 2, 3, 4, 5, 6].includes(plan.hour));
  }
});

test("IT's forged recording is the server's no-answer default (R10)", async () => {
  const host = L.createLocal({ delay: 0, rng: mulberry(42) });
  const c = open(host);
  await c.opened; c.sock.send('{"type":"start"}');
  const { gid } = await c.next('started');
  await c.next('morning');
  const g = host.peek(gid), hour = g.nights[0].plan.hour;
  const opts = g.lieOptions(hour, 1), want = opts.filter((o) => !o.exposedBy.length).find((o) => o.me === 'awake') || opts[0];
  c.sock.send(JSON.stringify({ type: 'ask', witness: g.killer, night: 1 }));
  const a = await c.next('answer');
  assert.strictEqual(a.me, want.me);
  assert.deepStrictEqual(a.saw, want.me === 'asleep' ? null : g.sanitizeLie(g.killer, want.saw, g.wouldSee(g.killer, hour, 1)));
});

// ---- the line bank (R11 to R14) ----
// play one whole game with a simple detective; returns every message
async function playAll(host, drng) {
  const sock = host(), msgs = [];
  let morning = null;
  await new Promise((resolve) => {
    sock.onmessage = (e) => {
      const m = JSON.parse(e.data); msgs.push(m);
      if (m.type === 'end') return resolve();
      if (m.type === 'morning') morning = { asks: 0 };
      if (m.type === 'state' && m.phase === 'morning' && morning) {
        if (morning.asks++ < 3 && m.questionsLeft > 0) sock.send(JSON.stringify({ type: 'ask', witness: m.alive[Math.floor(drng() * m.alive.length)], night: 1 + Math.floor(drng() * m.night) }));
        else sock.send('{"type":"sleep"}');
      }
    };
    sock.onopen = () => sock.send('{"type":"start"}');
  });
  return msgs;
}
const BANK = {
  taunts: ['The hum is older than your stars.', 'I am the quiet between your thoughts.'],
  itFinal: { won: ['You found me. The static still hums.'], lost: ['Sleep now, detective. I am patient.'] },
  lastWords: Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((v) => [v, Object.fromEntries([1, 2, 3, 4, 5, 6, 7].filter((c) => c !== v).map((c) => [c, [`Not ${['', 'Ruby', 'Amber', 'Sunny', 'Moss', 'Mint', 'Sky', 'Plum'][c]}... no.`]]))])),
  minds: Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((m) => [m, {
    awake: ['Listen closely.', 'Here is what I saw.', 'Ruby said to look.'],      // the last one names a mind: never used
    asleep: ['At {hour} a.m. I was asleep, light off, camera shut. I saw nothing.', 'I slept through {hour} a.m. and saw nothing.'],
    static: ['At {hour} a.m. my camera was only static, and something moved in it.', 'Static filled my camera at {hour} a.m.'],
  }])),
};

test('the fact sentence is word for word the offline fallback of server/mystery-ai.js (R12, R13)', async () => {
  for (let seed = 1; seed <= 40; seed++) {
    const host = L.createLocal({ delay: 0, rng: mulberry(500 + seed) });
    const msgs = await playAll(host, mulberry(seed));
    const gid = msgs.find((m) => m.type === 'started').gid, g = host.peek(gid);
    for (const a of msgs.filter((m) => m.type === 'answer')) assert.strictEqual(L.factsLine(a), await AI.speak(g, a.witness, a));
    for (const m of msgs.filter((m) => m.type === 'morning' && m.lastWords)) assert.strictEqual(m.lastWordsLine, await AI.lastWordsLine(m.victim, m.lastWords));
    const end = msgs.find((m) => m.type === 'end');
    assert.strictEqual(end.itWords, await AI.itFinal(g, end.result));
  }
});

test('lines come from the bank: a lead-in, then the engine\'s facts; provider kiro-bank (R11, R12, R14)', async () => {
  let awake = 0, asleep = 0, blinded = 0;
  const host = L.createLocal({ lines: BANK, delay: 0, rng: mulberry(77) });
  for (let game = 0; game < 30; game++) {
    const msgs = await playAll(host, mulberry(900 + game));
    for (const a of msgs.filter((m) => m.type === 'answer')) {
      assert.strictEqual(a.provider, 'kiro-bank');
      const kind = a.blinded ? 'static' : a.me === 'asleep' ? 'asleep' : 'awake';
      if (kind === 'awake') {
        awake++;
        const lead = BANK.minds[a.witness].awake.slice(0, 2).find((l) => a.line.startsWith(l + ' '));
        assert.ok(lead, 'no lead-in from the bank: ' + a.line);
        assert.strictEqual(a.line, lead + ' ' + L.factsLine(a));
      } else {
        kind === 'static' ? blinded++ : asleep++;
        assert.ok(BANK.minds[a.witness][kind].map((x) => x.replace('{hour}', a.hour)).includes(a.line), a.line);
      }
      assert.doesNotMatch(a.line, /Ruby said/);
    }
    for (const m of msgs.filter((m) => m.type === 'morning')) {
      assert.ok(BANK.taunts.includes(m.taunt), m.taunt);
      if (m.lastWords) assert.strictEqual(m.lastWordsLine, BANK.lastWords[m.victim][m.lastWords][0]);
    }
    const end = msgs.find((m) => m.type === 'end');
    assert.strictEqual(end.itWords, BANK.itFinal[end.result][0]);
  }
  assert.ok(awake > 0 && asleep > 0 && blinded > 0, JSON.stringify({ awake, asleep, blinded }));
});

test('the same variant is never picked twice in a row for a mind (R11)', async () => {
  const host = L.createLocal({ lines: BANK, delay: 0, rng: mulberry(4242) });
  const lastBy = new Map();
  let compared = 0;
  for (let game = 0; game < 40; game++) {
    for (const a of (await playAll(host, mulberry(3000 + game))).filter((m) => m.type === 'answer')) {
      const kind = a.blinded ? 'static' : a.me === 'asleep' ? 'asleep' : 'awake';
      const variant = kind === 'awake' ? BANK.minds[a.witness].awake.findIndex((l) => a.line.startsWith(l + ' ')) : BANK.minds[a.witness][kind].findIndex((x) => x.replace('{hour}', a.hour) === a.line);
      assert.ok(variant >= 0);
      const key = a.witness + ':' + kind;
      if (lastBy.has(key)) { assert.notStrictEqual(variant, lastBy.get(key), key + ' repeated a variant'); compared++; }
      lastBy.set(key, variant);
    }
  }
  assert.ok(compared > 50, 'too few repeats to compare: ' + compared);
});

test('a missing bank or a missing line falls back to the offline text, with no kiro-bank tag (R13)', async () => {
  const host = L.createLocal({ lines: { minds: { 1: { awake: [] } } }, delay: 0, rng: mulberry(5) });
  for (const a of (await playAll(host, mulberry(6))).filter((m) => m.type === 'answer')) {
    assert.strictEqual(a.line, L.factsLine(a));
    assert.strictEqual(a.provider, undefined);
  }
});
