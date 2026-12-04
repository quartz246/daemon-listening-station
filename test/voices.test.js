// The static page's voices (spec: .kiro/specs/daemon-pages/, requirements 21 to 26).
// No network: the synth is a stand-in, and the dry run is spawned with no key in its environment.
import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// register() only hands out ids when a voice is on; a placeholder key turns it on (nothing here calls OpenAI)
process.env.OPENAI_API_KEY = 'placeholder-for-the-test';
delete process.env.TTS;
const TTS = await import('../server/tts.js');
const MV = await import('../tools/make-voices.mjs');
const L = await MV.loadHost();
const { MINDS, SEES, HOURS } = await import('../server/mystery.js');
const LINES = JSON.parse(fs.readFileSync(path.join(ROOT, 'deploy/pages/lines.json'), 'utf8'));
const CLIPS = MV.plan(LINES, L);
const BY_ID = new Map(CLIPS.map((c) => [c.id, c]));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'daemon-voices-test-'));
test.after(() => fs.rmSync(TMP, { recursive: true, force: true }));
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

test('the clip id is the id of server/tts.js register(), in Node and in the browser host (R21)', async () => {
  for (const [who, text, dying] of [[3, 'Listen closely.', false], ['it', 'I was here before the first star.', false], [5, 'Not Ruby... no.', true], ['narrator', 'Night 1.', false]]) {
    const id = TTS.register(who, text, { dying });
    assert.match(id, /^[0-9a-f]{24}$/);
    assert.strictEqual(TTS.voiceId(who, text, dying), id);
    assert.strictEqual(await L.voiceId(who, text, dying), id);
  }
});

test('the instruction text is the one the live game sends (R21)', () => {
  assert.match(TTS.instructionsFor(1), /^You are a human mind trapped[\s\S]*Ruby, the station chief/);
  assert.ok(!TTS.instructionsFor('it').startsWith('You are a human mind'));
  assert.match(TTS.instructionsFor(4, true), /You are dying as you say this/);
  assert.strictEqual(TTS.instructionsFor('nobody'), TTS.instructionsFor('narrator'));
});

test('the plan is what requirement 21 lists, and the dry run is stable and calls nothing (R21, R22)', () => {
  const ok = (a) => (Array.isArray(a) ? a.filter((x) => typeof x === 'string' && x) : []);
  let want = 0;
  for (const m of Object.keys(MINDS)) {
    const mind = LINES.minds[m] || {};
    want += ok(mind.awake).filter(L.leadinOk).length + HOURS.length + SEES[m].length * (4 + 6);
    for (const k of ['asleep', 'static']) want += ok(mind[k]).filter((x) => x.includes('{hour}')).length * HOURS.length;
    for (const c of Object.keys(MINDS)) if (c !== m) want += ok((LINES.lastWords[m] || {})[c]).filter((x) => x.includes(MINDS[c].name)).length;
  }
  want += ok(LINES.taunts).filter((x) => !L.NAMES_RE.test(x)).length + ok(LINES.itFinal.won).length + ok(LINES.itFinal.lost).length;
  want += 6 + 7 * HOURS.length;
  assert.strictEqual(CLIPS.length, want);
  assert.strictEqual(new Set(CLIPS.map((c) => c.id)).size, CLIPS.length);
  const env = { ...process.env }; delete env.OPENAI_API_KEY;
  const listFile = path.join(ROOT, 'deploy/pages/voices.json'), before = fs.existsSync(listFile) ? fs.readFileSync(listFile, 'utf8') : null;
  const runs = [1, 2].map(() => spawnSync(process.execPath, [path.join(ROOT, 'tools/make-voices.mjs'), '--dry-run'], { cwd: ROOT, env, encoding: 'utf8' }));
  for (const r of runs) assert.strictEqual(r.status, 0, r.stderr);
  assert.strictEqual(runs[0].stdout, runs[1].stdout);
  const chars = CLIPS.reduce((n, c) => n + c.text.length, 0);
  assert.match(runs[0].stdout.split('\n')[0], new RegExp(`^make-voices: ${CLIPS.length} clips, ${chars} characters;`));
  assert.strictEqual(fs.existsSync(listFile) ? fs.readFileSync(listFile, 'utf8') : null, before, 'the dry run wrote voices.json');
});

// play whole games through the host with every clip available; every voice id must be planned, and no part left out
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

test('every clip the host asks for is in the list, in speaking order, none left out (R21, R23)', async () => {
  const host = L.createLocal({ lines: LINES, voices: CLIPS.map((c) => c.id), delay: 0, rng: mulberry(11) });
  const kinds = new Set(), parts = new Set();
  const text = (id) => { const c = BY_ID.get(id); assert.ok(c, 'a voice id that is not in the plan'); return c; };
  let games = 0;
  for (; games < 150; games++) {
    const msgs = await playAll(host, mulberry(7000 + games));
    const hello = msgs.find((m) => m.type === 'hello');
    assert.strictEqual(hello.voices, true);
    for (const m of msgs) {
      if (m.type === 'answer') {
        if (m.provider !== 'kiro-bank') { assert.strictEqual(m.voice, undefined); continue; }
        assert.ok(Array.isArray(m.voice), 'a bank line with no voice');
        const said = m.voice.map(text);
        for (const c of said) { assert.strictEqual(c.who, String(m.witness)); assert.strictEqual(c.dying, false); }
        if (m.blinded || m.me === 'asleep') { kinds.add(m.blinded ? 'static' : 'asleep'); assert.deepStrictEqual(said.map((c) => c.text), [m.line]); continue; }
        kinds.add('awake');
        assert.strictEqual(said.length, 2 + Object.keys(m.saw).length, 'a part of the awake line has no clip');
        // spoken in a row, the parts are the sentence on screen
        assert.strictEqual(said[0].text + ' ' + said[1].text + ' ' + said.slice(2).map((c) => c.text).join('; '), m.line);
        for (const v of Object.values(m.saw)) parts.add(v === null ? 'gone' : !v.length ? 'off' : v[0] < 0 ? 'blink' : v.length > 1 ? 'two' : 'on');
      } else if (m.type === 'morning') {
        assert.deepStrictEqual(m.narratorVoice.map(text).map((c) => [c.who, c.text]), [['narrator', `Night ${m.night}.`], ['narrator', `${MINDS[m.victim].name} was erased at ${m.hour} in the morning.`]]);
        if (m.lastWords) assert.deepStrictEqual(m.lastWordsVoice.map(text).map((c) => [c.who, c.dying, c.text]), [[String(m.victim), true, m.lastWordsLine]]);
        assert.deepStrictEqual(m.itVoice.map(text).map((c) => [c.who, c.text]), [['it', m.taunt]]);
      } else if (m.type === 'end') {
        assert.deepStrictEqual(m.itVoice.map(text).map((c) => [c.who, c.text]), [['it', m.itWords]]);
      }
    }
  }
  assert.deepStrictEqual([...kinds].sort(), ['asleep', 'awake', 'static']);
  assert.deepStrictEqual([...parts].sort(), ['blink', 'gone', 'off', 'on', 'two']);
});

test('ids missing from voices.json are left out, and with no voices.json no message has a voice (R23)', async () => {
  const some = CLIPS.filter((c) => c.who === 'narrator').map((c) => c.id);
  const msgs = await playAll(L.createLocal({ lines: LINES, voices: some, delay: 0, rng: mulberry(3) }), mulberry(4));
  for (const m of msgs) {
    for (const k of ['voice', 'lastWordsVoice', 'itVoice']) assert.strictEqual(m[k], undefined, m.type + ' ' + k);
    if (m.type === 'morning') assert.strictEqual(m.narratorVoice.length, 2);
  }
  const none = await playAll(L.createLocal({ lines: LINES, delay: 0, rng: mulberry(3) }), mulberry(4));
  assert.strictEqual(none.find((m) => m.type === 'hello').voices, false);
  for (const m of none) for (const k of Object.keys(m)) assert.doesNotMatch(k, /^voice$|Voice$/);
});

test('the maker skips existing clips, retries, honours --limit and stops on 401 (R22)', async () => {
  const dir = path.join(TMP, 'voices'), log = path.join(TMP, 'calls.jsonl');
  const calls = [];
  const fake = async (who, text, { dying }) => { calls.push([who, text, dying]); return Buffer.from('mp3:' + text); };
  let r = await MV.run({ clips: CLIPS, synth: fake, dir, limit: 5, log, pause: 0 });
  assert.deepStrictEqual([r.done, r.failed, calls.length], [5, 0, 5]);
  assert.deepStrictEqual(calls.map((c) => c[1]), CLIPS.slice(0, 5).map((c) => c.text));
  r = await MV.run({ clips: CLIPS, synth: fake, dir, limit: 3, log, pause: 0 });
  assert.deepStrictEqual([r.done, r.skipped, calls.length], [3, 5, 8]);
  assert.deepStrictEqual(calls.slice(5).map((c) => c[1]), CLIPS.slice(5, 8).map((c) => c.text));
  const list = path.join(TMP, 'voices.json');
  assert.strictEqual(MV.writeList(CLIPS, dir, list), 8);
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(list, 'utf8')), CLIPS.slice(0, 8).map((c) => c.id).sort());
  // a call that fails twice and then works is retried
  let n = 0;
  const flaky = async () => { if (n++ < 2) throw Object.assign(new Error('busy'), { status: 500 }); return Buffer.from('ok'); };
  r = await MV.run({ clips: CLIPS, synth: flaky, dir, limit: 1, log, pause: 0 });
  assert.deepStrictEqual([r.done, n], [1, 3]);
  // a refused key stops the run
  let refused = 0;
  const no = async () => { refused++; throw Object.assign(new Error('no'), { status: 401 }); };
  await assert.rejects(MV.run({ clips: CLIPS, synth: no, dir, log, pause: 0 }), (e) => e instanceof MV.AuthError && /401/.test(e.message));
  assert.ok(refused <= 6, 'kept calling after a 401: ' + refused);
  // the log has who, characters, milliseconds and bytes; no text, no key, no dates
  const rows = fs.readFileSync(log, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  for (const row of rows) {
    for (const k of Object.keys(row)) assert.ok(['who', 'characters', 'ms', 'bytes', 'error'].includes(k), k);
    assert.ok(!JSON.stringify(row).includes(process.env.OPENAI_API_KEY));
  }
});

test('the maker reads the key from the environment only, and the page shows no "written by Kiro" badge (R14, R22)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'tools/make-voices.mjs'), 'utf8');
  assert.doesNotMatch(src, /['"`][^'"`\n]*\.env\b[^'"`\n]*['"`]|dotenv/);
  assert.doesNotMatch(src, /console\.\w+\([^\n]*process\.env\.OPENAI_API_KEY/);
  const app = fs.readFileSync(path.join(ROOT, 'web/app.js'), 'utf8');
  assert.doesNotMatch(app, /written by Kiro/);
  assert.match(app, /p === 'kiro' \? ' <span class="mind-badge">Kiro<\/span>'/);
  assert.match(app, /Claude fallback/);
});
