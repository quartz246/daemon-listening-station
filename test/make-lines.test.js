// The line bank maker tools/make-lines.mjs (spec: .kiro/specs/daemon-pages/, requirements 12, 16 to 18).
// --check runs on small hand-made banks; the Kiro calls run against a stand-in kiro-cli (KIRO_BIN), never the real one.
import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { badLine, checkBank } from '../tools/make-lines.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TOOL = path.join(ROOT, 'tools', 'make-lines.mjs');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'daemon-lines-'));
test.after(() => fs.rmSync(TMP, { recursive: true, force: true }));
const run = (args, env = {}) => spawnSync(process.execPath, [TOOL, ...args], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, ...env } });

const GOOD = {
  taunts: ['The hum is older than your stars.', 'I am the quiet between your thoughts.'],
  itFinal: { won: ['You found me. Listen. The static still hums.'], lost: ['Sleep now, detective. I am patient.'] },
  lastWords: { 1: { 2: ["It's not Amber... not Amber...", 'Not Amber. I saw it.'] } },
  minds: { 1: { awake: ['Listen closely. Here is what I saw.'], asleep: ['At {hour} a.m. I was asleep, light off, camera shut. I saw nothing.'], static: ['At {hour} a.m. my camera filled with static. Something moved inside it.'] } },
};
const write = (name, bank) => { const f = path.join(TMP, name); fs.writeFileSync(f, JSON.stringify(bank)); return f; };

test('--check passes a good bank without calling Kiro (R18)', () => {
  const r = run(['--check', '--file', write('good.json', GOOD)], { KIRO_BIN: '/nonexistent/kiro' });
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /9 lines, 0 bad/);
});

test('--check exits 1 on any bad line and names it (R12, R17, R18)', () => {
  const bad = [
    ['a lead-in with a name', { minds: { 2: { awake: ['Ruby told me to look.'] } } }],
    ['a lead-in with a colour', { minds: { 2: { awake: ['I saw something red.'] } } }],
    ['a lead-in with an hour', { minds: { 2: { awake: ['At 3 I looked.'] } } }],
    ['a lead-in with ON', { minds: { 2: { awake: ['Everything was ON.'] } } }],
    ['a lead-in with blinking', { minds: { 2: { awake: ['Something was blinking.'] } } }],
    ['an asleep line without {hour}', { minds: { 2: { asleep: ['I was asleep.'] } } }],
    ['a taunt over 12 words', { taunts: ['one two three four five six seven eight nine ten eleven twelve thirteen'] }],
    ['a taunt with a name', { taunts: ['Plum cannot save you.'] }],
    ['last words without the cleared name', { lastWords: { 1: { 2: ['It was not her.'] } } }],
    ['last words without not', { lastWords: { 1: { 2: ['Amber is safe.'] } } }],
    ['last words with another name', { lastWords: { 1: { 2: ['Not Amber, maybe Sky.'] } } }],
    ['a gory word', { taunts: ['I will kill the lights.'] }],
    ['an unknown key', { voices: [] }],
  ];
  for (const [what, bank] of bad) {
    const r = run(['--check', '--file', write('bad.json', bank)]);
    assert.strictEqual(r.status, 1, what);
    assert.match(r.stderr, /^bad: /m, what);
  }
});

test('badLine keeps fact-free lead-ins and plain words', () => {
  assert.strictEqual(badLine('awake', 'Hold on. Let me look again.'), null);
  assert.strictEqual(badLine('lastWords', 'Not Moss... never Moss...', { cleared: 4 }), null);
  assert.ok(badLine('awake', 'My light was on.'));
  assert.deepStrictEqual(checkBank(GOOD), []);
});

// a stand-in kiro-cli: records its arguments, answers the taunt batch short the first time (so it retries)
const FAKE = path.join(TMP, 'fake-kiro.mjs');
fs.writeFileSync(FAKE, `#!${process.execPath}
import fs from 'node:fs';
const args = process.argv.slice(2), prompt = args[args.length - 1];
fs.appendFileSync(${JSON.stringify(path.join(TMP, 'calls.jsonl'))}, JSON.stringify(args.slice(0, -1)) + '\\n');
const n = fs.readFileSync(${JSON.stringify(path.join(TMP, 'calls.jsonl'))}, 'utf8').trim().split('\\n').length;
const many = (k, w) => Array.from({ length: k }, (_, i) => w + ' ' + 'ab'.repeat(i + 1) + '.');
let out;
if (/taunts/.test(prompt)) out = { taunts: n <= 2 ? ['The hum knows you.', 'Plum is mine.'] : many(30, 'The dark hums') };
else if (/"won"/.test(prompt)) out = { won: many(8, 'You found me, but listen'), lost: many(8, 'Sleep now, detective') };
else out = { leadins: ['Listen.', 'Here it is.', 'I looked.', 'I am not sure I am real.'], asleep: ['I slept at {hour} a.m. I saw nothing.', 'Asleep at {hour} a.m., camera shut.', 'At {hour} a.m. I was sleeping.'],
  static: ['At {hour} a.m. only static.', 'Static at {hour} a.m., something moving.', 'My camera hissed at {hour} a.m.'],
  lastWords: Object.fromEntries(['Amber', 'Sunny', 'Moss', 'Mint', 'Sky', 'Plum'].map((x) => [x, ['Not ' + x + '...', 'It was not ' + x + '.']])) };
console.log('> ' + JSON.stringify(out));
`);
fs.chmodSync(FAKE, 0o755);

test('the maker calls daemon-it and daemon-board, retries a short batch once, logs each call, merges --only (R16, R17)', () => {
  const file = path.join(TMP, 'made.json'), log = path.join(TMP, 'calls-log.jsonl');
  const r = run(['--only', 'it', '--file', file, '--log', log], { KIRO_BIN: FAKE });
  assert.strictEqual(r.status, 0, r.stderr);
  const calls = fs.readFileSync(path.join(TMP, 'calls.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  for (const a of calls) assert.deepStrictEqual(a.slice(0, 5), ['chat', '--no-interactive', '--agent', 'daemon-it', '--trust-tools=']);
  const entries = fs.readFileSync(log, 'utf8').trim().split('\n').map(JSON.parse);
  assert.strictEqual(entries.length, 3, 'taunts, taunts retry, final words');
  assert.strictEqual(entries.filter((e) => /retry/.test(e.asked)).length, 1);
  for (const e of entries) {
    for (const k of ['agent', 'asked', 'ms', 'kept', 'dropped']) assert.ok(k in e, k);
    assert.doesNotMatch(JSON.stringify(e), /\d{4}-\d\d-\d\d|"at"/, 'no dates in the call log');
  }
  let bank = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.ok(bank.taunts.length >= 30 && !bank.taunts.includes('Plum is mine.'));
  assert.strictEqual(bank.itFinal.won.length, 8);

  const r2 = run(['--only', 'Ruby', '--file', file, '--log', log], { KIRO_BIN: FAKE });
  assert.strictEqual(r2.status, 0, r2.stderr);
  bank = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.ok(bank.taunts.length >= 30, '--only Ruby kept the taunts');
  assert.strictEqual(bank.minds[1].awake.length, 4);
  assert.strictEqual(bank.lastWords[1][2].length, 2);
  assert.strictEqual(run(['--check', '--file', file]).status, 0);
  const last = fs.readFileSync(path.join(TMP, 'calls.jsonl'), 'utf8').trim().split('\n').map(JSON.parse).pop();
  assert.strictEqual(last[3], 'daemon-board');
});
