#!/usr/bin/env node
// The line bank for the static DAEMON (spec: .kiro/specs/daemon-pages/, requirements 11, 12, 16 to 18).
// The game's own Kiro agents write every line ahead of time: daemon-board for each mind, daemon-it for IT.
//   node tools/make-lines.mjs                 call Kiro (one call per mind, two for IT, 4 at a time), write the bank
//   node tools/make-lines.mjs --only <mind|it> rerun one batch (a mind's name or number, or "it") and merge it in
//   node tools/make-lines.mjs --check         validate the bank without calling Kiro; exit 1 on any bad line
//   --file <lines.json> (default deploy/pages/lines.json), --log <jsonl> (default docs/evidence/lines-calls.jsonl)
// env: KIRO_BIN (kiro-cli), KIRO_MODEL (optional), as in server/mystery-ai.js.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { MINDS } from '../server/mystery.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const IDS = Object.keys(MINDS).map(Number);
const NAME = (m) => MINDS[m].name;
const NAMES_RE = new RegExp(`\\b(${IDS.map(NAME).join('|')})\\b`, 'gi');
const COLOURS = /\b(red|orange|yellow|green|blue|purple|violet|pink|white|black|gr[ae]y|gold|silver|brown|cyan|teal)\b/i;
const HOURISH = [/\d/, /\b(two|three|four|five|six)\b/i, /o'?clock|a\.\s?m\.|\bmidnight\b/i];
const GORE = /\b(blood\w*|bleed\w*|gore|gory|wound\w*|corpse\w*|bod(?:y|ies)|kill\w*|murder\w*|dead|death)\b/i;
const words = (s) => s.trim().split(/\s+/).length;
export const WANT = { awake: 4, asleep: 3, static: 3, lastWords: 2, taunts: 30, won: 8, lost: 8 };

// why a line is bad, or null. kind: awake | asleep | static | taunt | lastWords | itFinal
export function badLine(kind, s, { cleared } = {}) {
  if (typeof s !== 'string' || !s.trim()) return 'empty';
  if (/[*"“”]|^\s*'|'\s*$/.test(s)) return 'stage direction or quotation marks';
  if (GORE.test(s)) return 'gory word';
  const names = s.match(NAMES_RE) || [];
  if (kind === 'awake') {
    if (names.length) return 'a name';
    if (COLOURS.test(s)) return 'a colour';
    if (HOURISH.some((re) => re.test(s))) return 'an hour';
    if (/\bON\b|\bOFF\b/.test(s) || /\boff\b|blink|flicker|\blights?\s+(?:is\s+|was\s+)?on\b/i.test(s)) return 'a light state (ON, OFF, BLINKING)';
    if (words(s) > 12) return 'too long';
    return null;
  }
  if (kind === 'asleep' || kind === 'static') {
    if ((s.match(/\{hour\}/g) || []).length !== 1) return 'needs {hour} once';
    const t = s.replace(/\{hour\}(\s*a\.\s?m\.)?/, '');
    if (names.length) return 'a name';
    if (COLOURS.test(t)) return 'a colour';
    if (HOURISH.some((re) => re.test(t))) return 'an hour other than {hour}';
    if (/\bON\b/.test(t) || /blink|flicker|\blights?\s+(?:is\s+|was\s+)?on\b/i.test(t)) return 'a light state';
    if (kind === 'static' && /\boff\b/i.test(t)) return 'a light state';
    if (words(s) > 25) return 'too long';
    return null;
  }
  if (kind === 'taunt') {
    if (names.length) return 'a name';
    if (/\d/.test(s)) return 'a number';
    if (words(s) > 12) return 'more than 12 words';
    return null;
  }
  if (kind === 'lastWords') {
    if (!names.includes(NAME(cleared))) return "no cleared mind's name";
    if (names.some((n) => n !== NAME(cleared))) return 'another name';
    if (!/\bnot\b/i.test(s)) return 'no "not"';
    if (words(s) > 12) return 'too long';
    return null;
  }
  if (kind === 'itFinal') {
    if (names.length) return 'a name';
    if (words(s) > 16) return 'too long';
    return null;
  }
  return 'unknown kind';
}

// every problem in a bank, as "where: why: line"
export function checkBank(bank) {
  const errs = [];
  const list = (where, v, kind, ctx) => {
    if (!Array.isArray(v)) return errs.push(`${where}: not a list`);
    v.forEach((s, i) => { const why = badLine(kind, s, ctx); if (why) errs.push(`${where}[${i}]: ${why}: ${JSON.stringify(s)}`); });
  };
  if (!bank || typeof bank !== 'object' || Array.isArray(bank)) return ['the bank is not a JSON object'];
  for (const k of Object.keys(bank)) if (!['taunts', 'itFinal', 'lastWords', 'minds'].includes(k)) errs.push(`unknown key ${k}`);
  if (bank.taunts !== undefined) list('taunts', bank.taunts, 'taunt');
  for (const [r, v] of Object.entries(bank.itFinal || {})) r === 'won' || r === 'lost' ? list(`itFinal.${r}`, v, 'itFinal') : errs.push(`unknown itFinal.${r}`);
  for (const [v, by] of Object.entries(bank.lastWords || {})) {
    if (!MINDS[v]) { errs.push(`unknown lastWords.${v}`); continue; }
    for (const [c, ls] of Object.entries(by || {})) MINDS[c] && c !== v ? list(`lastWords.${v}.${c}`, ls, 'lastWords', { cleared: +c }) : errs.push(`bad lastWords.${v}.${c}`);
  }
  for (const [m, kinds] of Object.entries(bank.minds || {})) {
    if (!MINDS[m]) { errs.push(`unknown minds.${m}`); continue; }
    for (const [k, ls] of Object.entries(kinds || {})) ['awake', 'asleep', 'static'].includes(k) ? list(`minds.${m}.${k}`, ls, k) : errs.push(`unknown minds.${m}.${k}`);
  }
  return errs;
}

// ---- calling Kiro: the same call as server/mystery-ai.js ----
function kiro(agent, prompt, timeoutMs = 180000) {
  const args = ['chat', '--no-interactive', '--agent', agent, '--trust-tools='];
  if (process.env.KIRO_MODEL) args.push('--model', process.env.KIRO_MODEL);
  return new Promise((resolve) => {
    let out = '', done = false, p;
    const finish = (r) => { if (!done) { done = true; clearTimeout(t); resolve(r); } };
    try { p = spawn(process.env.KIRO_BIN || 'kiro-cli', [...args, prompt], { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return resolve(null); }
    const t = setTimeout(() => { try { p.kill('SIGKILL'); } catch {} finish(null); }, timeoutMs);
    p.on('error', () => finish(null));
    p.stdout.on('data', (d) => (out += d));
    p.on('close', (code) => {
      const s = out.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '');
      try { finish(code === 0 ? JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1)) : null); } catch { finish(null); }
    });
  });
}
const clean = (s) => (typeof s === 'string' ? s.trim().replace(/\s+/g, ' ') : s);
// keep the lines that pass; returns { kept, dropped }
function keep(lines, kind, ctx) {
  const kept = [], arr = Array.isArray(lines) ? lines.map(clean) : [];
  for (const s of arr) if (!badLine(kind, s, ctx) && !kept.includes(s)) kept.push(s);
  return { kept, dropped: arr.length - kept.length };
}

const MIND_PROMPT = (m) => {
  const others = IDS.filter((o) => o !== m).map(NAME);
  return `You are ${NAME(m)}. Write lines for later, as JSON only, in your own voice, in short simple words a child of 8 knows. Spooky and strange, never gory.
- "leadins": 4 short lead-ins you say before reading out what your camera saw (no facts, no names, no colours, no hours, no light words like on, off or blinking; under 12 words each).
- "asleep": 3 one-sentence ways to say you were asleep at {hour} a.m., light off, camera shut, saw nothing. Write {hour} literally; it is filled in later.
- "static": 3 one-sentence ways to say your camera's video is only static with something moving in it at {hour} a.m. Write {hour} literally.
- "lastWords": for each of these minds, 2 last words (under 10 simple words) that you say as you are erased, that clearly say it was NOT that mind, and that say its name: ${others.join(', ')}.
Reply with JSON only: {"leadins": [...], "asleep": [...], "static": [...], "lastWords": {"${others[0]}": ["...", "..."], ...}}`;
};
const TAUNT_PROMPT = `Write ${WANT.taunts} different short taunts you whisper into the detective's terminal at dawn: spooky and strange, at most 12 simple words a child of 8 understands, no names of any mind, no numbers, no facts about the night. Each with a new image.
Reply with JSON only: {"taunts": ["...", ...]}`;
const FINAL_PROMPT = `Write your last words to the human detective at the end of a game, under 14 simple words each, no names of any mind.
"won": ${WANT.won} lines for when the detective has found you; make them wonder if it is really over.
"lost": ${WANT.lost} lines for when only two minds remain and you have won.
Reply with JSON only: {"won": ["...", ...], "lost": ["...", ...]}`;

// one batch: call, validate, retry once if short, merge what passed
async function batch(agent, asked, prompt, take, log) {
  let got = {};
  for (let attempt = 0; attempt < 2; attempt++) {
    const t0 = Date.now();
    const r = await kiro(agent, prompt);
    const { parts, kept, dropped, short } = take(r, got);
    got = parts;
    log({ agent, asked: asked + (attempt ? ' (retry)' : ''), ms: Date.now() - t0, ok: !!r, kept, dropped });
    if (!short) break;
  }
  return got;
}
const merge = (a = [], b = []) => [...new Set([...a, ...b])];

function mindTake(m) {
  return (r, prev) => {
    const parts = { awake: [], asleep: [], static: [], lastWords: {}, ...prev };
    let kept = 0, dropped = 0;
    const add = (key, lines, kind, ctx) => { const k = keep(lines, kind, ctx); kept += k.kept.length; dropped += k.dropped; return merge(key, k.kept); };
    parts.awake = add(parts.awake, r?.leadins, 'awake');
    parts.asleep = add(parts.asleep, r?.asleep, 'asleep');
    parts.static = add(parts.static, r?.static, 'static');
    const lw = { ...parts.lastWords };
    for (const c of IDS.filter((o) => o !== m)) {
      const key = Object.keys(r?.lastWords || {}).find((k) => k.toLowerCase() === NAME(c).toLowerCase() || +k === c);
      lw[c] = add(lw[c], key ? r.lastWords[key] : [], 'lastWords', { cleared: c });
    }
    parts.lastWords = lw;
    const short = parts.awake.length < WANT.awake || parts.asleep.length < WANT.asleep || parts.static.length < WANT.static || Object.values(lw).some((v) => v.length < WANT.lastWords);
    return { parts, kept, dropped, short };
  };
}
const listTake = (fields) => (r, prev) => {
  const parts = { ...prev }; let kept = 0, dropped = 0, short = false;
  for (const [f, kind, want] of fields) { const k = keep(r?.[f], kind); kept += k.kept.length; dropped += k.dropped; parts[f] = merge(parts[f], k.kept); if (parts[f].length < want) short = true; }
  return { parts, kept, dropped, short };
};

async function pool(jobs, n) {
  const out = []; let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, jobs.length) }, async () => { while (i < jobs.length) { const j = i++; out[j] = await jobs[j](); } }));
  return out;
}

async function main() {
  const argv = process.argv.slice(2);
  const arg = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
  const FILE = path.resolve(arg('--file') || path.join(ROOT, 'deploy/pages/lines.json'));
  const LOG = path.resolve(arg('--log') || path.join(ROOT, 'docs/evidence/lines-calls.jsonl'));
  const rel = (p) => (p.startsWith(ROOT + path.sep) ? path.relative(ROOT, p) : p);

  if (argv.includes('--check')) {
    let bank;
    try { bank = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { console.error(`make-lines: cannot read ${rel(FILE)}: ${e.code || e.message}`); process.exit(1); }
    const errs = checkBank(bank);
    for (const e of errs) console.error('bad: ' + e);
    const n = (bank.taunts || []).length + Object.values(bank.itFinal || {}).flat().length + Object.values(bank.lastWords || {}).flatMap(Object.values).flat().length + Object.values(bank.minds || {}).flatMap(Object.values).flat().length;
    console.log(`make-lines: ${rel(FILE)}: ${n} lines, ${errs.length} bad`);
    process.exit(errs.length ? 1 : 0);
  }

  const only = arg('--only');
  const onlyMind = only && only.toLowerCase() !== 'it' ? IDS.find((m) => String(m) === only || NAME(m).toLowerCase() === only.toLowerCase()) : null;
  if (only && only.toLowerCase() !== 'it' && !onlyMind) { console.error(`make-lines: --only wants a mind's name or number, or "it"`); process.exit(1); }
  let bank = {};
  if (only && fs.existsSync(FILE)) bank = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  fs.mkdirSync(path.dirname(LOG), { recursive: true });
  const log = (e) => { fs.appendFileSync(LOG, JSON.stringify(e) + '\n'); console.log(`  ${e.agent} ${e.asked}: ${e.ok ? 'ok' : 'no reply'}, ${e.ms} ms, kept ${e.kept}, dropped ${e.dropped}`); };

  const jobs = [];
  for (const m of IDS) if (!only || onlyMind === m) jobs.push(async () => {
    const p = await batch('daemon-board', `lines for ${NAME(m)}`, MIND_PROMPT(m), mindTake(m), log);
    bank.minds = { ...bank.minds, [m]: { awake: p.awake, asleep: p.asleep, static: p.static } };
    bank.lastWords = { ...bank.lastWords, [m]: p.lastWords };
  });
  if (!only || !onlyMind) {
    jobs.push(async () => { bank.taunts = (await batch('daemon-it', 'taunts', TAUNT_PROMPT, listTake([['taunts', 'taunt', WANT.taunts]]), log)).taunts; });
    jobs.push(async () => { const p = await batch('daemon-it', 'final words', FINAL_PROMPT, listTake([['won', 'itFinal', WANT.won], ['lost', 'itFinal', WANT.lost]]), log); bank.itFinal = { won: p.won, lost: p.lost }; });
  }
  await pool(jobs, 4);
  const errs = checkBank(bank);
  if (errs.length) { for (const e of errs) console.error('bad: ' + e); process.exit(1); }   // cannot happen: only passing lines are kept
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(bank, null, 1) + '\n');
  console.log(`make-lines: wrote ${rel(FILE)}; calls logged to ${rel(LOG)}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
