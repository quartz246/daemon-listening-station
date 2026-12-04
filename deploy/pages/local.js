// DAEMON with no server (spec: .kiro/specs/daemon-pages/). The browser game host: a port of handle, night and end
// in server/mystery-server.js and of the AI layer's no-model paths in server/mystery-ai.js. The rules engine
// (./mystery.js, a byte-for-byte copy of server/mystery.js) decides every fact; lines come from lines.json,
// a bank written ahead of time by the daemon-it and daemon-board Kiro agents, else the offline fallback text.
// Speaks the same messages as the server through a WebSocket-shaped object: window.DaemonLocal() returns it.
import { Mystery, MINDS, SEES, HOURS, RULES, UNLOCK, DOOR } from './mystery.js';

// same text as PERSONAS in server/mystery-ai.js (a test keeps them in step)
export const PERSONAS = {
  1: 'Ruby: the station chief. Clipped, proud, gives orders to hide that she no longer knows if she is the original Ruby or a copy that only remembers being her.',
  2: 'Amber: the youngest. Talks fast, apologises, very kind. Counts things to stay herself. Afraid that when she is erased no one will notice the difference.',
  3: 'Sunny: statistician, bad jokes when scared. Has calculated that the noise is not random, and wishes he had not.',
  4: 'Moss: quiet, very slow. Notices small things. Has started to hear the static as words and is no longer sure which thoughts are his.',
  5: 'Mint: sarcastic engineer, trusts no one, especially Ruby. Thinks they were all fools to upload. Bitter, because the body she left behind died years ago.',
  6: 'Sky: dreamy theorist. Talks about the static like music, like a cathedral. Half in love with the thing that is killing them.',
  7: 'Plum: the old professor who led the project. Formal, a little senile, Latin phrases. Carries the guilt: he built the door the thing came through.',
};
const name = (m) => (+m === DOOR ? "the detective's door eye" : MINDS[Math.abs(m)].name);
const NAMES_RE = new RegExp(`\\b(${Object.values(MINDS).map((m) => m.name).join('|')})\\b`, 'i');
// a lead-in must carry no fact (requirement 12); make-lines.mjs checks the same, this is a second guard
const LEADIN_BAD = [NAMES_RE, /\b(red|orange|yellow|green|blue|purple|violet|pink|white|black|gr[ae]y|gold|silver|brown|cyan|teal)\b/i,
  /\d/, /\b(two|three|four|five|six)\b/i, /o'?clock|a\.\s?m\.|\bmidnight\b/i, /\bON\b|\bOFF\b/, /\boff\b/i, /blink|flicker/i, /\blights?\s+(?:is\s+|was\s+)?on\b/i];
export const leadinOk = (s) => typeof s === 'string' && !!s.trim() && !LEADIN_BAD.some((re) => re.test(s));

// The offline fallbacks of server/mystery-ai.js, word for word.
export function factsLine(note) {
  if (note.blinded) return `At ${note.hour} a.m. something got into my camera. The video is only static, with something moving in it.`;
  if (note.me === 'asleep') return `I was ASLEEP at ${note.hour} a.m.: my light was off and my camera was shut, I saw nothing.`;
  return `I was AWAKE at ${note.hour} a.m. My camera saw: ` + Object.entries(note.saw || {}).map(([t, v]) => `${name(t)}'s machine: ${v === null ? 'already gone' : !v.length ? 'light OFF' : v[0] < 0 ? `${name(-v[0])}'s light BLINKING on and off` : v.length > 1 ? `TWO colours at once, ${v.map(name).join(' and ')}` : `${name(v[0])}'s light ON`}`).join('; ');
}
const lastWordsFallback = (cleared) => `It's... not ${name(cleared)}... it's not...`;
const IT_FINAL = { won: 'You found me this time. But the static is everywhere.', lost: 'Only two lights left. Sleep well, detective.' };
const TAUNTS = [
  'I can see you looking at the screen.',
  'I was here before the first star.',
  'Every light goes out. I am the dark.',
  'Count them again, detective. Now count yourself.',
  'Listen to the hum. That is me.',
  'You blinked. I moved.',
];

// createLocal({ storage, lines, delay, rng }) returns DaemonLocal: () => a WebSocket-shaped socket.
// storage: sessionStorage or a stand-in; lines: the parsed lines.json or null; delay: pacing scale (0 in tests).
export function createLocal({ storage = null, lines = null, delay = 1, rng = Math.random } = {}) {
  const bank = lines && typeof lines === 'object' ? lines : {};
  const SESS = new Map();                 // gid -> { gid, g, lastMorning, answers }
  const lastPick = new Map();             // "mind:kind" -> index of the variant used last
  const rand = (n) => Math.floor(rng() * n);
  // a random variant, never the same one twice in a row for the same key
  function pick(key, list) {
    if (!Array.isArray(list) || !list.length) return null;
    let i = rand(list.length);
    if (list.length > 1 && i === lastPick.get(key)) i = (i + 1 + rand(list.length - 1)) % list.length;
    lastPick.set(key, i); return list[i];
  }
  const wait = (ms) => (ms * delay > 0 ? new Promise((r) => setTimeout(r, ms * delay)) : null);

  // ---- the AI layer with no model: engine's best option, the bank's words ----
  function killerPlan(game) {
    const seen = new Set();
    const opts = game.planOptions().filter((o) => { const key = o.plan.victim + ':' + o.plan.blind + ':' + o.plan.puppet; if (seen.has(key)) return false; seen.add(key); return true; }).slice(0, 6);
    const past = new Set(game.nights.map((t) => t.plan.taunt));
    const all = (bank.taunts || []).filter((t) => typeof t === 'string' && t && !NAMES_RE.test(t));
    const fresh = all.filter((t) => !past.has(t)), pool = fresh.length ? fresh : all.length ? all : TAUNTS;   // new ones first
    const taunt = pool[rand(pool.length)];
    const o = opts[0];
    if (!o) return { ...game.fallbackPlan(), why: 'fallback', taunt };
    const plan = { ...o.plan, hour: HOURS[rand(HOURS.length)], why: "the engine's best-ranked plan", taunt };
    return game.validPlan(plan) ? plan : { ...game.fallbackPlan(), why: 'fallback (invalid plan)', taunt };
  }
  function killerLie(game, hour, night) {
    const opts = game.lieOptions(hour, night);
    const safe = opts.filter((o) => !o.exposedBy.length);
    const o = safe.find((x) => x.me === 'awake') || opts[0];
    return { me: o.me, saw: o.saw };
  }
  // facts from the engine only; the bank gives the words around them. IT speaks with the lead-ins of the mind it wears.
  function speak(witness, note) {
    const facts = factsLine(note), mind = (bank.minds || {})[witness] || {};
    let line = null;
    if (note.blinded || note.me === 'asleep') {
      const kind = note.blinded ? 'static' : 'asleep';
      const s = pick(witness + ':' + kind, (mind[kind] || []).filter((x) => typeof x === 'string' && x.includes('{hour}')));
      if (s) line = s.split('{hour}').join(String(note.hour));
    } else {
      const lead = pick(witness + ':awake', (mind.awake || []).filter(leadinOk));
      if (lead) line = lead.trim() + ' ' + facts;
    }
    return line ? { line: line.slice(0, 300), provider: 'kiro-bank' } : { line: facts.slice(0, 300) };
  }
  function lastWordsLine(victim, cleared) {
    const s = pick(victim + ':last:' + cleared, (((bank.lastWords || {})[victim] || {})[cleared] || []).filter((x) => typeof x === 'string' && x.includes(name(cleared))));
    return (s || lastWordsFallback(cleared)).slice(0, 160);
  }
  function itFinal(result) {
    const s = pick('it:' + result, ((bank.itFinal || {})[result] || []).filter((x) => typeof x === 'string' && x && !NAMES_RE.test(x)));
    return (s || IT_FINAL[result === 'won' ? 'won' : 'lost']).slice(0, 200);
  }

  // ---- saving: like persist and load in server/mystery-server.js, in storage ----
  const KEY = (gid) => 'daemon-local-' + gid;
  function persist(x) {
    if (!storage) return;
    try {
      if (x.g.phase === 'over') { storage.removeItem(KEY(x.gid)); return; }
      const { rng: _r, ...data } = x.g;
      storage.setItem(KEY(x.gid), JSON.stringify({ g: { ...data, alive: [...x.g.alive] }, lastMorning: x.lastMorning, answers: x.answers }));
    } catch {}
  }
  function load(gid) {
    if (SESS.has(gid)) return SESS.get(gid).g.phase === 'over' ? null : SESS.get(gid);
    if (!/^[a-z0-9]{6,12}$/.test(gid) || !storage) return null;
    try {
      const d = JSON.parse(storage.getItem(KEY(gid)));
      const g = Object.assign(new Mystery({ killer: d.g.killer, rng }), d.g, { alive: new Set(d.g.alive), rng });
      if (g.phase === 'over') return null;
      const x = { gid, g, lastMorning: d.lastMorning, answers: d.answers || [] };
      SESS.set(gid, x); return x;
    } catch { return null; }
  }
  const newGid = () => { let s = ''; while (s.length < 8) s += Math.floor(rng() * 36).toString(36); return s; };

  function DaemonLocal() {
    const sock = { readyState: 0, onopen: null, onmessage: null, onclose: null, onerror: null };
    let x = null, chain = Promise.resolve();
    const send = (m) => { if (sock.readyState !== 1) return; const data = JSON.stringify(m); setTimeout(() => { if (sock.readyState === 1 && sock.onmessage) sock.onmessage({ data }); }, 0); };
    sock.send = (raw) => {
      if (sock.readyState !== 1) return;
      let m; try { m = JSON.parse(raw); } catch { return; }
      if (!m || typeof m !== 'object') return;
      if (m.type === 'ping') return send({ type: 'pong' });
      if (m.type === 'clientlog') return;        // no logs on a static page
      chain = chain.then(() => handle(m)).catch(() => send({ type: 'error', text: 'Something broke in the wire. Try again.' })).finally(() => { if (x) persist(x); });
    };
    sock.close = () => { if (sock.readyState === 3) return; sock.readyState = 3; setTimeout(() => sock.onclose && sock.onclose({}), 0); };
    setTimeout(() => {
      sock.readyState = 1;
      if (sock.onopen) sock.onopen({});
      send({ type: 'hello', minds: MINDS, sees: SEES, hours: HOURS, rules: RULES, unlock: UNLOCK, personas: PERSONAS, voices: false });
    }, 0);

    async function handle(m) {
      if (m.type === 'resume') {
        const sess = load(String(m.gid || ''));
        if (!sess) return send({ type: 'resume-failed' });
        x = sess;
        return send({ type: 'resumed', gid: sess.gid, morning: sess.lastMorning, answers: sess.answers, ...sess.g.publicState() });
      }
      if (m.type === 'start') {
        const gid = newGid();
        x = { gid, g: new Mystery({ rng }), lastMorning: null, answers: [] };
        SESS.set(gid, x); persist(x);
        send({ type: 'started', gid });
        return night(x);
      }
      const s = x; if (!s) return;
      const g = s.g; if (g.phase === 'over') return;
      const state = () => send({ type: 'state', ...g.publicState() });
      if (m.type === 'ask') {
        await wait(1200);                        // the "loading video" moment the server spends thinking
        const witness = +m.witness, n = +m.night || g.night;
        const hour = +m.hour || g.nights[n - 1]?.plan.hour;
        const lie = witness === g.killer ? killerLie(g, hour, n) : undefined;
        const note = g.ask(witness, hour, lie, n);
        if (note.error) return send({ type: 'error', text: note.error });
        const ans = { type: 'answer', ...note, ...speak(witness, note) };
        s.answers.push(ans); send(ans); state();
      } else if (m.type === 'watch') {
        const r = g.setWatch(+m.mind);
        if (r.error) return send({ type: 'error', text: r.error });
        state();
      } else if (m.type === 'accuse') {
        const r = g.accuse(+m.mind);
        if (r.error) return send({ type: 'error', text: r.error });
        send({ type: 'accused', mind: +m.mind, ...r }); state();
        if (g.phase === 'over') end(s);
      } else if (m.type === 'sleep') {
        // dusk here means the page reloaded during the night: run that night again (nothing of it was kept)
        if (g.phase === 'dusk') return night(s);
        if (g.phase !== 'morning') return state();
        g.endMorning(); persist(s);
        await night(s);
      }
    }
    async function night(s) {
      const g = s.g;
      send({ type: 'night', night: g.night + 1 });
      await wait(3500);                          // the night screen
      const plan = killerPlan(g);
      const news = g.runNight(plan);
      const t = g.tonight();
      const words = news.lastWords ? lastWordsLine(news.victim, news.lastWords) : null;
      s.lastMorning = { type: 'morning', ...news, lastWordsLine: words, taunt: t.plan.taunt || null };
      send(s.lastMorning);
      send({ type: 'state', ...g.publicState() });
      if (g.phase === 'over') end(s);
    }
    function end(s) {
      const g = s.g;
      send({ type: 'end', result: g.result, ...g.reveal(), itWords: itFinal(g.result) });
    }
    return sock;
  }
  DaemonLocal.peek = (gid) => SESS.get(gid)?.g;   // for tests: the hidden truth of a game in this host
  return DaemonLocal;
}

// in the browser: load the line bank (a static file, not game state) and offer the transport to app.js
if (typeof window !== 'undefined') {
  let lines = null;
  try { const r = await fetch('lines.json', { cache: 'no-cache' }); if (r.ok) lines = await r.json(); } catch {}
  let storage = null; try { storage = (typeof sessionStorage !== 'undefined' ? sessionStorage : window.sessionStorage) || null; } catch {}
  window.DaemonLocal = createLocal({ storage, lines });
}
