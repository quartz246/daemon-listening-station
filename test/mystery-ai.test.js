// The AI layer calls Kiro agents, falls back to Claude, and logs every call (spec: .kiro/specs/daemon-kiro-agents/).
// Kiro and Claude are fake scripts in a temp dir; the call log goes to a temp file.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Mystery, MINDS, SEES } from '../server/mystery.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'mystery-ai-test-'));
const LOG = path.join(TMP, 'ai_calls.jsonl');
const KIRO_SEEN = path.join(TMP, 'kiro-argv.jsonl');
const CLAUDE_SEEN = path.join(TMP, 'claude-argv.jsonl');

// Fake kiro-cli: insists on the right flags and agent, then prints canned JSON (coloured, with Kiro's "> " marker).
const FAKE_KIRO = `#!${process.execPath}
const fs = require('fs');
const a = process.argv.slice(2);
fs.appendFileSync(${JSON.stringify(KIRO_SEEN)}, JSON.stringify(a) + '\\n');
if (process.env.FAKE_KIRO_FAIL === '1') { console.error('kiro is down'); process.exit(1); }
const agent = a[a.indexOf('--agent') + 1];
if (a[0] !== 'chat' || !a.includes('--no-interactive') || !a.includes('--trust-tools=') || !['daemon-it', 'daemon-board'].includes(agent)) { console.error('bad args'); process.exit(3); }
if (agent === 'daemon-it') console.log('\\x1b[32m> \\x1b[0m{"option": 2, "hour": 4, "why": "kiro chose", "taunt": "The hum is mine now."}');
else console.log('> Kiro says my light was on.');
`;
// Fake claude: prompt on stdin, system prompt in argv.
const FAKE_CLAUDE = `#!${process.execPath}
const fs = require('fs');
let input = '';
process.stdin.on('data', (d) => (input += d));
process.stdin.on('end', () => {
  fs.appendFileSync(${JSON.stringify(CLAUDE_SEEN)}, JSON.stringify({ argv: process.argv.slice(2), input }) + '\\n');
  if (process.env.FAKE_CLAUDE_FAIL === '1') process.exit(1);
  if (input.includes('Reply with JSON only')) console.log('{"option": 1, "hour": 5, "why": "claude chose", "taunt": "Quiet now. Listen."}');
  else console.log('Claude says my light was on.');
});
`;
const KIRO = path.join(TMP, 'fake-kiro');
const CLAUDE = path.join(TMP, 'fake-claude');
fs.writeFileSync(KIRO, FAKE_KIRO, { mode: 0o755 });
fs.writeFileSync(CLAUDE, FAKE_CLAUDE, { mode: 0o755 });

delete process.env.MYSTERY_AI;
Object.assign(process.env, { KIRO_BIN: KIRO, CLAUDE_BIN: CLAUDE, AI_LOG: LOG, GHOST_CWD: path.join(TMP, 'ghost-cwd') });
delete process.env.KIRO_MODEL;
const ai = await import('../server/mystery-ai.js');

const lines = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
const lastLog = () => lines(LOG).at(-1);
const reset = () => { for (const f of [LOG, KIRO_SEEN, CLAUDE_SEEN]) fs.rmSync(f, { force: true }); delete process.env.FAKE_KIRO_FAIL; delete process.env.FAKE_CLAUDE_FAIL; };
const morning = () => { const g = new Mystery({ rng: () => 0.5, killer: 4 }); g.runNight({ victim: 5, hour: 3, mask: 2 }); return g; };

test.after(() => fs.rmSync(TMP, { recursive: true, force: true }));

test('killerPlan asks the Kiro agent daemon-it and logs provider kiro', async () => {
  reset();
  const g = new Mystery({ rng: () => 0.5, killer: 4 });
  const plan = await ai.killerPlan(g);
  assert.equal(plan.why, 'kiro chose');
  assert.equal(plan.hour, 4);
  assert.equal(plan.taunt, 'The hum is mine now.');
  assert.ok(g.validPlan(plan));
  const argv = lines(KIRO_SEEN)[0];
  assert.deepEqual(argv.slice(0, 5), ['chat', '--no-interactive', '--agent', 'daemon-it', '--trust-tools=']);
  assert.match(argv.at(-1), /You are the thing wearing Moss/);
  assert.equal(lines(CLAUDE_SEEN).length, 0);
  const log = lastLog();
  assert.deepEqual(Object.keys(log).sort(), ['agent', 'at', 'fn', 'ms', 'ok', 'provider']);
  assert.deepEqual({ fn: log.fn, agent: log.agent, provider: log.provider, ok: log.ok }, { fn: 'killerPlan', agent: 'daemon-it', provider: 'kiro', ok: true });
  assert.equal(typeof log.ms, 'number');
  assert.ok(!Number.isNaN(Date.parse(log.at)));
});

test('speak asks the Kiro agent daemon-board, also for IT posing as a board, and logs provider kiro', async () => {
  reset();
  const g = morning();
  for (const witness of [6, 4]) {          // 6 is innocent, 4 is IT
    const note = witness === 4 ? g.ask(4, 3, { me: 'awake', saw: { 3: [3], 5: [5] } }) : g.ask(witness, 3);
    assert.equal(await ai.speak(g, witness, note), 'Kiro says my light was on.');
    const argv = lines(KIRO_SEEN).at(-1);
    assert.equal(argv[argv.indexOf('--agent') + 1], 'daemon-board');
    assert.match(argv.at(-1), new RegExp(`You are ${MINDS[witness].name}\\.`));
    assert.deepEqual({ fn: lastLog().fn, agent: lastLog().agent, provider: lastLog().provider, ok: lastLog().ok }, { fn: 'speak', agent: 'daemon-board', provider: 'kiro', ok: true });
  }
  assert.equal(lines(CLAUDE_SEEN).length, 0);
});

test('KIRO_MODEL is passed to Kiro as --model', async () => {
  reset();
  process.env.KIRO_MODEL = 'some-model';
  try { await ai.itFinal(morning(), 'won'); } finally { delete process.env.KIRO_MODEL; }
  const argv = lines(KIRO_SEEN)[0];
  assert.equal(argv[argv.indexOf('--model') + 1], 'some-model');
  assert.equal(argv[argv.indexOf('--agent') + 1], 'daemon-it');
});

test('when Kiro exits 1, killerPlan falls back to Claude with the agent prompt and steering, and logs claude-fallback', async () => {
  reset();
  process.env.FAKE_KIRO_FAIL = '1';
  const g = new Mystery({ rng: () => 0.5, killer: 4 });
  const plan = await ai.killerPlan(g);
  assert.equal(plan.why, 'claude chose');
  assert.equal(plan.hour, 5);
  assert.ok(g.validPlan(plan));
  assert.equal(lines(KIRO_SEEN).length, 1);
  const c = lines(CLAUDE_SEEN)[0];
  const sys = c.argv[c.argv.indexOf('--system-prompt') + 1];
  assert.match(sys, /You ARE IT/);                         // daemon-it's prompt
  assert.match(sys, /Mint's eye watches Sky and Plum/);    // .kiro/steering/daemon.md
  assert.match(c.input, /You are the thing wearing Moss/);
  assert.deepEqual({ fn: lastLog().fn, agent: lastLog().agent, provider: lastLog().provider, ok: lastLog().ok }, { fn: 'killerPlan', agent: 'daemon-it', provider: 'claude-fallback', ok: true });
  assert.equal(lines(LOG).length, 1);
});

test('when Kiro exits 1, speak falls back to Claude and logs claude-fallback', async () => {
  reset();
  process.env.FAKE_KIRO_FAIL = '1';
  const g = morning();
  assert.equal(await ai.speak(g, 6, g.ask(6, 3)), 'Claude says my light was on.');
  const c = lines(CLAUDE_SEEN)[0];
  assert.match(c.argv[c.argv.indexOf('--system-prompt') + 1], /Plum: the old professor/);   // daemon-board's prompt
  assert.deepEqual({ fn: lastLog().fn, agent: lastLog().agent, provider: lastLog().provider, ok: lastLog().ok }, { fn: 'speak', agent: 'daemon-board', provider: 'claude-fallback', ok: true });
});

test('when Kiro and Claude both fail, speak says its plain facts and the log says ok false', async () => {
  reset();
  process.env.FAKE_KIRO_FAIL = '1';
  process.env.FAKE_CLAUDE_FAIL = '1';
  const g = morning();
  const line = await ai.speak(g, 6, g.ask(6, 3));
  assert.match(line, /^I was (AWAKE|ASLEEP) at 3 a\.m\./);
  assert.deepEqual({ provider: lastLog().provider, ok: lastLog().ok }, { provider: 'claude-fallback', ok: false });
});

test('MYSTERY_AI=test spawns nothing and logs nothing', () => {
  reset();
  const script = `import { Mystery } from './server/mystery.js'; import * as ai from './server/mystery-ai.js';
const g = new Mystery({ rng: () => 0.5, killer: 4 });
const plan = await ai.killerPlan(g); g.runNight(plan);
const line = await ai.speak(g, 6, g.ask(6, 3));
console.log(JSON.stringify({ why: plan.why, line, last: await ai.lastWordsLine(5, 2), fin: await ai.itFinal(g, 'won') }));`;
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', script], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, MYSTERY_AI: 'test' } });
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.equal(out.why, 'fallback (no answer from the model)');
  assert.match(out.line, /^I was (AWAKE|ASLEEP) at 3 a\.m\./);
  assert.equal(out.last, "It's... not Amber... it's not...");
  assert.equal(out.fin, 'You found me this time. But the static is everywhere.');
  assert.equal(lines(KIRO_SEEN).length, 0);
  assert.equal(lines(CLAUDE_SEEN).length, 0);
  assert.equal(lines(LOG).length, 0);
});

test('both agents have no tools and load the daemon steering; daemon-board carries every persona', () => {
  for (const name of ['daemon-it', 'daemon-board']) {
    const a = JSON.parse(fs.readFileSync(path.join(ROOT, '.kiro', 'agents', name + '.json'), 'utf8'));
    assert.equal(a.name, name);
    assert.deepEqual(a.tools, []);
    assert.deepEqual(a.allowedTools ?? [], []);
    assert.deepEqual(a.mcpServers ?? {}, {});
    assert.ok(a.resources.includes('file://.kiro/steering/daemon.md'));
  }
  const board = JSON.parse(fs.readFileSync(path.join(ROOT, '.kiro', 'agents', 'daemon-board.json'), 'utf8')).prompt;
  for (const p of Object.values(ai.PERSONAS)) assert.ok(board.includes(p), p.slice(0, 20));
});

test('the steering file states who sees whom exactly as the engine does', () => {
  const md = fs.readFileSync(path.join(ROOT, '.kiro', 'steering', 'daemon.md'), 'utf8');
  for (const [m, [a, b]] of Object.entries(SEES)) assert.ok(md.includes(`${MINDS[m].name}'s eye watches ${MINDS[a].name} and ${MINDS[b].name}.`), MINDS[m].name);
});
