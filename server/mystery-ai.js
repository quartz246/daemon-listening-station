// The minds' voices and IT's decisions, powered by Kiro agents (spec: .kiro/specs/daemon-kiro-agents/).
// IT is .kiro/agents/daemon-it.json; every board's spoken line (IT's public voice too) is .kiro/agents/daemon-board.json.
// Shared game facts live in .kiro/steering/daemon.md. Claude is only a logged fallback when Kiro fails or times out.
// Facts never come from the LLM: the engine computes IT's options (and what each one risks);
// the LLM chooses among them and phrases every line in character.
// env: KIRO_BIN (kiro-cli), KIRO_MODEL (optional), CLAUDE_BIN (claude), GHOST_MODEL, GHOST_CWD, AI_LOG (data/ai_calls.jsonl).
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, appendFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MINDS, SEES, HOURS, watchersOf, DOOR } from './mystery.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const MODEL = process.env.GHOST_MODEL || 'claude-sonnet-5-5';
const CWD = process.env.GHOST_CWD || '/tmp/claude-1000/ghost-cwd';
mkdirSync(CWD, { recursive: true });
const OFFLINE = process.env.MYSTERY_AI === 'test';
const IT = 'daemon-it', BOARD = 'daemon-board';

// The web page shows these; the same text is in daemon-board's prompt (a test keeps them in step).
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

// Run one process; resolves { out } on exit 0 with output, else { why }. Never rejects.
function run(bin, args, { cwd, input = null, timeoutMs }) {
  return new Promise((resolve) => {
    let done = false, out = '';
    const finish = (r) => { if (!done) { done = true; clearTimeout(t); resolve(r); } };
    let p;
    try { p = spawn(bin, args, { cwd, stdio: [input == null ? 'ignore' : 'pipe', 'pipe', 'ignore'] }); }
    catch (e) { return resolve({ why: 'spawn failed: ' + e.code }); }
    const t = setTimeout(() => { try { p.kill('SIGKILL'); } catch {} finish({ why: 'timeout' }); }, timeoutMs);
    p.on('error', (e) => finish({ why: 'spawn failed: ' + e.code }));
    p.stdout.on('data', (d) => (out += d));
    p.on('close', (code) => finish(code !== 0 ? { why: 'exit ' + code } : out.trim() ? { out } : { why: 'empty reply' }));
    if (input != null) { p.stdin.on('error', () => {}); p.stdin.end(input); }
  });
}
// kiro-cli may colour its reply and mark it with "> "
const kiroText = (s) => s.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').trim().replace(/^>\s*/, '').trim();
// Claude fallback gets the same instructions Kiro loads: the agent's prompt plus the steering file.
function agentSystem(agent) {
  const prompt = JSON.parse(readFileSync(join(ROOT, '.kiro', 'agents', agent + '.json'), 'utf8')).prompt;
  const facts = readFileSync(join(ROOT, '.kiro', 'steering', 'daemon.md'), 'utf8').replace(/^---\n[\s\S]*?\n---\n/, '');
  return `${prompt}\n\n${facts}`;
}
function logCall(entry) {
  const file = process.env.AI_LOG || join(ROOT, 'data', 'ai_calls.jsonl');
  try { mkdirSync(dirname(file), { recursive: true }); appendFileSync(file, JSON.stringify(entry) + '\n'); } catch {}
}

async function ai(fn, agent, prompt, timeoutMs = 25000) {
  if (OFFLINE) return null;
  const t0 = Date.now();
  const args = ['chat', '--no-interactive', '--agent', agent, '--trust-tools='];
  if (process.env.KIRO_MODEL) args.push('--model', process.env.KIRO_MODEL);
  const k = await run(process.env.KIRO_BIN || 'kiro-cli', [...args, prompt], { cwd: ROOT, timeoutMs });
  let out = k.out ? kiroText(k.out) : '', provider = 'kiro';
  if (!out) {
    provider = 'claude-fallback';
    console.error(`[mystery-ai] ${fn}: kiro ${k.why || 'empty reply'}; falling back to claude`);
    let sys = null;
    try { sys = agentSystem(agent); } catch {}
    const c = sys ? await run(process.env.CLAUDE_BIN || 'claude', ['-p', '--model', MODEL, '--tools', '', '--no-session-persistence', '--setting-sources', 'local', '--system-prompt', sys], { cwd: CWD, input: prompt, timeoutMs }) : {};
    out = c.out ? c.out.trim() : '';
  }
  logCall({ at: new Date().toISOString(), fn, agent, provider, ms: Date.now() - t0, ok: !!out });
  return out || null;
}
const clean = (s) => String(s).trim().replace(/^\*([^*]+)\*$/, '$1').replace(/\*[^*]{0,80}\*/g, '').replace(/[*_]/g, '').replace(/\s+/g, ' ').replace(/["“”]\s+["“”]/g, ' ').replace(/\s+([,.;:!?])/g, '$1').replace(/([.!?…])\s*[,;]\s*/g, '$1 ').trim().replace(/^["“”']+|["“”']+$/g, '').trim();
const json = (s) => { try { return JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1)); } catch { return null; } };
const NAMES_RE = new RegExp(`\\b(${Object.values(MINDS).map((m) => m.name).join('|')})\\b`, 'i');

// ---- IT: the dusk plan. The engine ranks the options; IT chooses, and taunts the detective ----
export async function killerPlan(game) {
  const k = game.killer;
  const seen = new Set();
  const opts = game.planOptions().filter((o) => { const key = o.plan.victim + ':' + o.plan.blind + ':' + o.plan.puppet; if (seen.has(key)) return false; seen.add(key); return true; }).slice(0, 6);
  const sus = game.publicSuspects().filter((m) => m !== k);
  const pastTaunts = game.nights.map((t) => t.plan.taunt).filter(Boolean);
  const blindText = (o) => o.plan.blind == null ? 'blind no eye' : o.plan.blind === DOOR ? `blind the detective's door eye (aimed at ${name(game.watch)}${o.blindPointsAtMe ? ' — you: they may notice' : ' — a decoy'})` : `blind ${name(o.plan.blind)}'s eye (it watches ${SEES[o.plan.blind].map(name).join(' and ')}${o.blindPointsAtMe ? ' — one of them is you: the detective may notice' : ' — a decoy'})`;
  const describe = (o, i) => `${i + 1}. erase ${name(o.plan.victim)}, wear ${name(o.plan.mask)}'s colour, ${blindText(o)}${o.plan.puppet ? ', and spend your only PUPPET LIGHT (your machine flickers instead of going dark)' : ''}. Eyes that will still be on your machine: ${o.eyesOnMe.map(name).join(', ') || 'none'}.`;
  const prompt = `You are the thing wearing ${name(k)}. It is dusk: plan tonight.
Living: ${[...game.alive].map(name).join(', ')}. The detective's door eye is aimed at: ${game.watch != null ? name(game.watch) : 'nothing'}. Puppet lights left: ${game.puppets}. The detective still suspects: ${sus.map(name).join(', ') || 'only you'} (and you).
Recordings the detective has pulled: ${JSON.stringify(game.notes.map((n) => ({ night: n.night, eye: name(n.witness) })))}.
Your options tonight (best first, by how well they hide you):
${opts.map(describe).join('\n')}
Choose one. Then pick an hour 1-6, and write a short taunt${pastTaunts.length ? ` (NEW: do not reuse any image, idea or opening words of your earlier taunts: ${pastTaunts.map((x) => JSON.stringify(x)).join(' ')})` : ''} you will whisper into the detective's terminal at dawn: spooky and strange, at most 12 simple words a child of 8 understands, no names of any mind, no facts about the night.
Reply with JSON only: {"option": 1-${opts.length}, "hour": 1-6, "why": "one sentence, your reasoning", "taunt": "..."}`;
  const r = json(await ai('killerPlan', IT, prompt) || '');
  const o = opts[(+r?.option || 1) - 1] || opts[0];
  const hour = HOURS.includes(+r?.hour) ? +r.hour : HOURS[Math.floor(Math.random() * HOURS.length)];
  let taunt = r?.taunt ? clean(r.taunt).slice(0, 160) : '';
  if (!taunt || NAMES_RE.test(taunt)) taunt = TAUNTS[Math.floor(Math.random() * TAUNTS.length)];
  if (!o) return { ...game.fallbackPlan(), why: 'fallback', taunt };
  const plan = { ...o.plan, hour, why: String(r?.why || 'fallback (no answer from the model)').slice(0, 220), taunt };
  return game.validPlan(plan) ? plan : { ...game.fallbackPlan(), why: 'fallback (invalid plan)', taunt };
}
const TAUNTS = [
  'I can see you looking at the screen.',
  'I was here before the first star.',
  'Every light goes out. I am the dark.',
  'Count them again, detective. Now count yourself.',
  'Listen to the hum. That is me.',
  'You blinked. I moved.',
];

// ---- IT: the forged recording. The engine lists forgeries and who could expose each one ----
export async function killerLie(game, hour, night) {
  const k = game.killer;
  const opts = game.lieOptions(hour, night);
  const describe = (o) => `"${o.id}": ${o.me === 'asleep' ? 'claim you were asleep, eye shut (safe, but sleeping at every death looks bad)' : o.framed ? `claim you were awake and saw ${name(o.framed)}'s light dark (frames ${name(o.framed)})` : 'claim you were awake and show the true picture of what your eye watches'}. Exposed if the detective pulls: ${o.exposedBy.map(name).join(', ') || 'no one'}.`;
  const past = game.notes.filter((n) => n.witness === k).map((n) => `night ${n.night}: you claimed ${n.me}`);
  const prompt = `You are the thing wearing ${name(k)}. The detective is pulling your eye's recording.
Night ${night}, ${hour} a.m.: you were away erasing. Forge your recording. ${past.length ? 'Your past claims: ' + past.join('; ') + '.' : ''}
Options:\n${opts.map(describe).join('\n')}
Reply with JSON only: {"choice": "<id>"}`;
  const r = json(await ai('killerLie', IT, prompt) || '');
  const safe = opts.filter((o) => !o.exposedBy.length);
  const o = opts.find((x) => x.id === r?.choice) || safe.find((x) => x.me === 'awake') || opts[0];
  return { me: o.me, saw: o.saw };
}

// ---- every mind's spoken line (facts fixed; the LLM only phrases) ----
export async function speak(game, witness, note) {
  let facts;
  if (note.blinded) facts = `At ${note.hour} a.m. something got into my camera. The video is only static, with something moving in it.`;
  else if (note.me === 'asleep') facts = `I was ASLEEP at ${note.hour} a.m.: my light was off and my camera was shut, I saw nothing.`;
  else facts = `I was AWAKE at ${note.hour} a.m. My camera saw: ` + Object.entries(note.saw || {}).map(([t, v]) => `${name(t)}'s machine: ${v === null ? 'already gone' : !v.length ? 'light OFF' : v[0] < 0 ? `${name(-v[0])}'s light BLINKING on and off` : v.length > 1 ? `TWO colours at once, ${v.map(name).join(' and ')}` : `${name(v[0])}'s light ON`}`).join('; ');
  const fallback = facts;
  // IT, when questioned, speaks through daemon-board too: in public it is just the mind it wears.
  const line = await ai('speak', BOARD, `You are ${name(witness)}. Speak in character, 1-2 short sentences. State EXACTLY these facts and no others: ${facts}
The detective plays back your camera's video from ${note.hour} a.m., night ${note.night}, and asks what you saw. Answer.`, 15000);
  return (line ? clean(line) : fallback).slice(0, 300) || fallback;
}

export async function lastWordsLine(victim, cleared) {
  const fallback = `It's... not ${name(cleared)}... it's not...`;
  const line = await ai('lastWordsLine', BOARD, `You are ${name(victim)}. You are being erased. In this last second you see the thing up close, and you know one thing for certain: it is NOT ${name(cleared)}. Say your last words in under 10 simple words a child understands; they must clearly say it was not ${name(cleared)}.
Your last words:`, 12000);
  return (line ? clean(line) : fallback).slice(0, 160) || fallback;
}

// ---- IT's last words to the detective, at the end ----
export async function itFinal(game, result) {
  const fb = result === 'won' ? 'You found me this time. But the static is everywhere.' : 'Only two lights left. Sleep well, detective.';
  const line = await ai('itFinal', IT, `You are the thing that wore ${name(game.killer)}. Speak directly to the human detective. ` +
    (result === 'won' ? 'The detective has found you. Say one last thing, under 14 simple words. Make them wonder if it is really over.' : 'Only two minds remain; you have won. Say one thing to the detective, under 14 simple words.'), 12000);
  return (line ? clean(line) : fb).slice(0, 200) || fb;
}
export { HOURS, watchersOf };
