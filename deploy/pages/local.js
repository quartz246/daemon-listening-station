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
export const NAMES_RE = new RegExp(`\\b(${Object.values(MINDS).map((m) => m.name).join('|')})\\b`, 'i');
// a lead-in must carry no fact (requirement 12); make-lines.mjs checks the same, this is a second guard
const LEADIN_BAD = [NAMES_RE, /\b(red|orange|yellow|green|blue|purple|violet|pink|white|black|gr[ae]y|gold|silver|brown|cyan|teal)\b/i,
  /\d/, /\b(two|three|four|five|six)\b/i, /o'?clock|a\.\s?m\.|\bmidnight\b/i, /\bON\b|\bOFF\b/, /\boff\b/i, /blink|flicker/i, /\blights?\s+(?:is\s+|was\s+)?on\b/i];
export const leadinOk = (s) => typeof s === 'string' && !!s.trim() && !LEADIN_BAD.some((re) => re.test(s));

// The offline fallbacks of server/mystery-ai.js, word for word.
export function factsLine(note) {
  if (note.blinded) return `At ${note.hour} a.m. something got into my camera. The video is only static, with something moving in it.`;
  if (note.me === 'asleep') return `I was ASLEEP at ${note.hour} a.m.: my light was off and my camera was shut, I saw nothing.`;
  return awakeHead(note.hour) + ' ' + Object.entries(note.saw || {}).map(([t, v]) => machinePart(t, v)).join('; ');
}
// the parts of the awake fact sentence; each is also one voice clip (tools/make-voices.mjs renders the same texts)
export const awakeHead = (hour) => `I was AWAKE at ${hour} a.m. My camera saw:`;
export const machinePart = (t, v) => `${name(t)}'s machine: ${v === null ? 'already gone' : !v.length ? 'light OFF' : v[0] < 0 ? `${name(-v[0])}'s light BLINKING on and off` : v.length > 1 ? `TWO colours at once, ${v.map(name).join(' and ')}` : `${name(v[0])}'s light ON`}`;
// the narrator's morning line, as the server says it ("Night N. X was erased at H in the morning."), in two clips
export const narratorNight = (n) => `Night ${n}.`;
export const narratorErased = (m, hour) => `${name(m)} was erased at ${hour} in the morning.`;
// the clip id of server/tts.js: sha256 of "who|dying|text", first 24 hex (crypto.subtle: the same in the browser and Node)
export async function voiceId(who, text, dying = false) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${who}|${dying}|${text}`));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 24);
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

// createLocal({ storage, lines, voices, delay, rng }) returns DaemonLocal: () => a WebSocket-shaped socket.
// storage: sessionStorage or a stand-in; lines: the parsed lines.json or null; voices: the ids of voices.json or null;
// delay: pacing scale (0 in tests).
export function createLocal({ storage = null, lines = null, voices = null, delay = 1, rng = Math.random } = {}) {
  const bank = lines && typeof lines === 'object' ? lines : {};
  const CLIPS = Array.isArray(voices) && globalThis.crypto?.subtle ? new Set(voices) : null;
  // the clip ids of [who, text, dying] parts in speaking order, those not in voices.json left out; null when none
  async function clips(parts) {
    if (!CLIPS) return null;
    const ids = (await Promise.all(parts.map(([who, text, dying]) => voiceId(who, text, !!dying)))).filter((id) => CLIPS.has(id));
    return ids.length ? ids : null;
  }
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
  const bankTaunts = new Set();          // taunts that came from the bank (the built-in ones have no voice)
  const wait = (ms) => (ms * delay > 0 ? new Promise((r) => setTimeout(r, ms * delay)) : null);

  // ---- the AI layer with no model: engine's best option, the bank's words ----
  function killerPlan(game) {
    const seen = new Set();
    const opts = game.planOptions().filter((o) => { const key = o.plan.victim + ':' + o.plan.blind + ':' + o.plan.puppet; if (seen.has(key)) return false; seen.add(key); return true; }).slice(0, 6);
    const past = new Set(game.nights.map((t) => t.plan.taunt));
    const all = (bank.taunts || []).filter((t) => typeof t === 'string' && t && !NAMES_RE.test(t));
    const fresh = all.filter((t) => !past.has(t)), pool = fresh.length ? fresh : all.length ? all : TAUNTS;   // new ones first
    if (pool !== TAUNTS) pool.forEach((t) => bankTaunts.add(t));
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
    let line = null, parts = null;            // parts: the voice clips [who, text], only for a line from the bank
    if (note.blinded || note.me === 'asleep') {
      const kind = note.blinded ? 'static' : 'asleep';
      const s = pick(witness + ':' + kind, (mind[kind] || []).filter((x) => typeof x === 'string' && x.includes('{hour}')));
      if (s) { line = s.split('{hour}').join(String(note.hour)); parts = [[witness, line.slice(0, 300)]]; }
    } else {
      const lead = pick(witness + ':awake', (mind.awake || []).filter(leadinOk));
      if (lead) {
        line = lead.trim() + ' ' + facts;
        parts = [[witness, lead.trim()], [witness, awakeHead(note.hour)], ...Object.entries(note.saw || {}).map(([t, v]) => [witness, machinePart(t, v)])];
      }
    }
    return line ? { line: line.slice(0, 300), provider: 'kiro-bank', parts } : { line: facts.slice(0, 300), parts: null };
  }
  function lastWordsLine(victim, cleared) {
    const s = pick(victim + ':last:' + cleared, (((bank.lastWords || {})[victim] || {})[cleared] || []).filter((x) => typeof x === 'string' && x.includes(name(cleared))));
    return { text: (s || lastWordsFallback(cleared)).slice(0, 160), bank: !!s };
  }
  function itFinal(result) {
    const s = pick('it:' + result, ((bank.itFinal || {})[result] || []).filter((x) => typeof x === 'string' && x && !NAMES_RE.test(x)));
    return { text: (s || IT_FINAL[result === 'won' ? 'won' : 'lost']).slice(0, 200), bank: !!s };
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
      send({ type: 'hello', minds: MINDS, sees: SEES, hours: HOURS, rules: RULES, unlock: UNLOCK, personas: PERSONAS, voices: !!CLIPS });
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
        const { parts, ...said } = speak(witness, note);
        const ans = { type: 'answer', ...note, ...said };
        const voice = parts && await clips(parts);
        if (voice) ans.voice = voice;
        s.answers.push(ans); send(ans); state();
      } else if (m.type === 'watch') {
        const r = g.setWatch(+m.mind);
        if (r.error) return send({ type: 'error', text: r.error });
        state();
      } else if (m.type === 'accuse') {
        const r = g.accuse(+m.mind);
        if (r.error) return send({ type: 'error', text: r.error });
        send({ type: 'accused', mind: +m.mind, ...r }); state();
        if (g.phase === 'over') await end(s);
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
      const lw = news.lastWords ? lastWordsLine(news.victim, news.lastWords) : null, taunt = t.plan.taunt || null;
      s.lastMorning = { type: 'morning', ...news, lastWordsLine: lw ? lw.text : null, taunt };
      if (CLIPS) {   // the same voice keys as the server, as arrays of clips; none for a built-in line
        const v = {
          narratorVoice: await clips([['narrator', narratorNight(news.night)], ['narrator', narratorErased(news.victim, news.hour)]]),
          lastWordsVoice: lw && lw.bank ? await clips([[news.victim, lw.text, true]]) : null,
          itVoice: taunt && bankTaunts.has(taunt) ? await clips([['it', taunt]]) : null,
        };
        for (const k in v) if (v[k]) s.lastMorning[k] = v[k];
      }
      send(s.lastMorning);
      send({ type: 'state', ...g.publicState() });
      if (g.phase === 'over') await end(s);
    }
    async function end(s) {
      const g = s.g, w = itFinal(g.result);
      const m = { type: 'end', result: g.result, ...g.reveal(), itWords: w.text };
      const voice = w.bank && await clips([['it', w.text]]);
      if (voice) m.itVoice = voice;
      send(m);
    }
    return sock;
  }
  DaemonLocal.peek = (gid) => SESS.get(gid)?.g;   // for tests: the hidden truth of a game in this host
  return DaemonLocal;
}

// in the browser: load the line bank and the voice list (static files, not game state) and offer the transport to app.js
if (typeof window !== 'undefined') {
  let lines = null, voices = null;
  try { const r = await fetch('lines.json', { cache: 'no-cache' }); if (r.ok) lines = await r.json(); } catch {}
  try { const r = await fetch('voices.json', { cache: 'no-cache' }); if (r.ok) { const v = await r.json(); if (Array.isArray(v)) voices = v; } } catch {}
  let storage = null; try { storage = (typeof sessionStorage !== 'undefined' ? sessionStorage : window.sessionStorage) || null; } catch {}
  window.DaemonLocal = createLocal({ storage, lines, voices });
}
