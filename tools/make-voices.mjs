#!/usr/bin/env node
// The voice clips for the static DAEMON (spec: .kiro/specs/daemon-pages/, requirements 21 and 22).
// Renders every line the static game can speak with the live game's voices (server/tts.js) to
// deploy/pages/voices/<id>.mp3, and writes deploy/pages/voices.json: the sorted ids whose file exists.
//   node tools/make-voices.mjs             render the missing clips (needs OPENAI_API_KEY in the environment)
//   node tools/make-voices.mjs --dry-run   print the count and characters; call nothing
//   node tools/make-voices.mjs --limit N   render only the first N missing clips
// The key is read from the environment only; it is never printed, and no .env file is read.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { MINDS, SEES, HOURS } from '../server/mystery.js';
import { voiceId, synth as openaiSynth } from '../server/tts.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAGES = path.join(ROOT, 'deploy/pages');
const IDS = Object.keys(MINDS).map(Number);
const NIGHTS = [1, 2, 3, 4, 5, 6];

// the browser host, loaded as the built site has it (local.js beside the engine), so the wording and filters are its own
export async function loadHost() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'daemon-voices-'));
  try {
    fs.copyFileSync(path.join(PAGES, 'local.js'), path.join(tmp, 'local.js'));
    fs.copyFileSync(path.join(ROOT, 'server/mystery.js'), path.join(tmp, 'mystery.js'));
    return await import(pathToFileURL(path.join(tmp, 'local.js')).href);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

// every clip the host can ask for: [{ id, who, dying, text }], no duplicates, in a stable order
export function plan(lines, L) {
  const bank = lines && typeof lines === 'object' ? lines : {};
  const out = [], seen = new Set();
  const add = (who, text, dying = false) => {
    if (typeof text !== 'string' || !text) return;
    const id = voiceId(who, text, dying);
    if (!seen.has(id)) { seen.add(id); out.push({ id, who: String(who), dying, text }); }
  };
  const strs = (a) => (Array.isArray(a) ? a.filter((x) => typeof x === 'string' && x) : []);
  for (const m of IDS) {
    const mind = (bank.minds || {})[m] || {};
    // a. awake: lead-ins, the "I was AWAKE" part, and each thing each watched machine can show
    for (const lead of strs(mind.awake).filter(L.leadinOk)) add(m, lead.trim());
    for (const h of HOURS) add(m, L.awakeHead(h));
    for (const t of SEES[m]) for (const v of [[t], [], [-t], null, ...IDS.filter((c) => c !== t).map((c) => [t, c])]) add(m, L.machinePart(t, v));
    // b. asleep and static, with the hour filled in
    for (const kind of ['asleep', 'static']) for (const s of strs(mind[kind]).filter((x) => x.includes('{hour}'))) for (const h of HOURS) add(m, s.split('{hour}').join(String(h)).slice(0, 300));
  }
  // c. last words, in the victim's dying voice
  for (const v of IDS) for (const c of IDS) if (c !== v) {
    for (const s of strs(((bank.lastWords || {})[v] || {})[c]).filter((x) => x.includes(MINDS[c].name))) add(v, s.slice(0, 160), true);
  }
  // d. IT: taunts and final lines
  for (const s of strs(bank.taunts).filter((x) => !L.NAMES_RE.test(x))) add('it', s);
  for (const r of ['won', 'lost']) for (const s of strs((bank.itFinal || {})[r]).filter((x) => !L.NAMES_RE.test(x))) add('it', s.slice(0, 200));
  // e. the narrator
  for (const n of NIGHTS) add('narrator', L.narratorNight(n));
  for (const m of IDS) for (const h of HOURS) add('narrator', L.narratorErased(m, h));
  return out;
}

export class AuthError extends Error {}
// render the clips whose file is missing: `concurrency` at a time, each retried `retries` times; 401/403 stops the run
export async function run({ clips, synth, dir, limit = Infinity, log = null, concurrency = 6, retries = 3, pause = 3000 }) {
  fs.mkdirSync(dir, { recursive: true });
  const file = (c) => path.join(dir, c.id + '.mp3');
  const missing = clips.filter((c) => !fs.existsSync(file(c))), todo = missing.slice(0, limit);
  const res = { done: 0, failed: 0, skipped: clips.length - missing.length };   // skipped: the file was already there
  let stop = null, next = 0;
  const note = (o) => { if (log) { fs.mkdirSync(path.dirname(log), { recursive: true }); fs.appendFileSync(log, JSON.stringify(o) + '\n'); } };
  async function one(c) {
    for (let attempt = 0; ; attempt++) {
      const t0 = Date.now();
      try {
        const buf = await synth(c.who, c.text, { dying: c.dying });
        if (!buf || !buf.length) throw Object.assign(new Error('empty audio'), { status: 'empty' });
        fs.writeFileSync(file(c), buf);
        note({ who: c.who, characters: c.text.length, ms: Date.now() - t0, bytes: buf.length });
        res.done++; return;
      } catch (e) {
        note({ who: c.who, characters: c.text.length, ms: Date.now() - t0, bytes: 0, error: e.status ?? 'network' });
        if (e.status === 401 || e.status === 403) { stop = stop || new AuthError(`OpenAI refused the key (HTTP ${e.status}). Check OPENAI_API_KEY; nothing more was sent.`); return; }
        if (attempt >= retries) { res.failed++; console.error(`make-voices: gave up on a ${c.who} clip (${e.status ?? e.message})`); return; }
        await new Promise((r) => setTimeout(r, pause * (attempt + 1)));
        if (stop) return;
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, todo.length) }, async () => {
    while (!stop && next < todo.length) await one(todo[next++]);
  }));
  if (stop) throw stop;
  return res;
}

// voices.json: the sorted ids of the clips that exist, so the page never asks for a missing file
export function writeList(clips, dir, out) {
  const ids = clips.filter((c) => fs.existsSync(path.join(dir, c.id + '.mp3'))).map((c) => c.id).sort();
  fs.writeFileSync(out, JSON.stringify(ids) + '\n');
  return ids.length;
}

async function main() {
  const argv = process.argv.slice(2);
  const dry = argv.includes('--dry-run');
  const li = argv.indexOf('--limit');
  const limit = li >= 0 ? Number(argv[li + 1]) : Infinity;
  if (li >= 0 && !(Number.isInteger(limit) && limit >= 0)) { console.error('make-voices: --limit needs a whole number'); process.exit(1); }
  const linesFile = path.join(PAGES, 'lines.json');
  if (!fs.existsSync(linesFile)) { console.error('make-voices: no deploy/pages/lines.json (run tools/make-lines.mjs first)'); process.exit(1); }
  const L = await loadHost();
  const clips = plan(JSON.parse(fs.readFileSync(linesFile, 'utf8')), L);
  const dir = path.join(PAGES, 'voices');
  const chars = (a) => a.reduce((n, c) => n + c.text.length, 0);
  const missing = clips.filter((c) => !fs.existsSync(path.join(dir, c.id + '.mp3')));
  console.log(`make-voices: ${clips.length} clips, ${chars(clips)} characters; ${missing.length} missing (${chars(missing)} characters)`);
  if (dry) return;
  if (missing.length && !process.env.OPENAI_API_KEY) { console.error('make-voices: OPENAI_API_KEY is not set in the environment'); process.exit(1); }
  const todo = Math.min(missing.length, limit);
  if (todo) console.log(`make-voices: rendering ${todo} clips, 6 at a time`);
  let res = { done: 0, failed: 0 }, code = 0;
  try { res = await run({ clips, synth: openaiSynth, dir, limit, log: path.join(ROOT, 'docs/evidence/voices-calls.jsonl') }); }
  catch (e) { if (!(e instanceof AuthError)) throw e; console.error('make-voices: ' + e.message); code = 1; }
  const listed = writeList(clips, dir, path.join(PAGES, 'voices.json'));
  console.log(`make-voices: rendered ${res.done}, failed ${res.failed}; voices.json lists ${listed} of ${clips.length} clips`);
  if (res.failed) code = 1;
  process.exit(code);
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
