// The static build for Cloudflare Pages (spec: .kiro/specs/daemon-pages/, requirements 1 to 4, 15 and 19).
// Runs tools/pages-build.mjs into temp folders; never writes dist/.
import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUILD = path.join(ROOT, 'tools', 'pages-build.mjs');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'daemon-pages-'));
test.after(() => fs.rmSync(TMP, { recursive: true, force: true }));

const build = (...args) => spawnSync(process.execPath, [BUILD, ...args], { cwd: ROOT, encoding: 'utf8' });
const walk = (d, base = d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name), base) : [path.relative(base, path.join(d, e.name))]);

// a tiny hand-made bank, so the wording with a bank is checked even before deploy/pages/lines.json exists
const SAMPLE = path.join(TMP, 'lines.json');
fs.writeFileSync(SAMPLE, JSON.stringify({ taunts: ['The hum is older than your stars.'] }));
// a tiny voice list with two stand-in clips (requirement 25)
const VDIR = path.join(TMP, 'pages');
const CLIP_IDS = ['0123456789abcdef01234567', 'fedcba9876543210fedcba98'];
fs.mkdirSync(path.join(VDIR, 'voices'), { recursive: true });
for (const id of CLIP_IDS) fs.writeFileSync(path.join(VDIR, 'voices', id + '.mp3'), Buffer.from([0xff, 0xf3, 0x44, 0xc4]));
fs.writeFileSync(path.join(VDIR, 'voices', 'not-listed.mp3'), 'x');
fs.writeFileSync(path.join(VDIR, 'voices.json'), JSON.stringify(CLIP_IDS));
const OUT = path.join(TMP, 'out');
const r = build('--out', OUT, '--lines', SAMPLE, '--voices', path.join(VDIR, 'voices.json'));
const NOBANK = path.join(TMP, 'out-nobank');
const r2 = build('--out', NOBANK, '--lines', path.join(TMP, 'no-such-lines.json'), '--voices', path.join(TMP, 'no-such-voices.json'));

test('the build writes the site: web/, the engine, the host, the bank, _headers (R1)', () => {
  assert.strictEqual(r.status, 0, r.stderr);
  const files = walk(OUT);
  for (const f of walk(path.join(ROOT, 'web')).filter((f) => !path.basename(f).startsWith('.'))) assert.ok(files.includes(f), f + ' missing');
  for (const f of ['mystery.js', 'local.js', 'boot.js', '_headers', 'lines.json']) assert.ok(files.includes(f), f + ' missing');
  assert.match(fs.readFileSync(path.join(OUT, '_headers'), 'utf8'), /^\/\*\n\s+cache-control: no-cache/);
  for (const f of files) assert.ok(r.stdout.includes(f), 'the build does not list ' + f);
});

test('the build copies voices.json and the listed clips, and builds without them (R25)', () => {
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(OUT, 'voices.json'), 'utf8')), CLIP_IDS);
  assert.deepStrictEqual(fs.readdirSync(path.join(OUT, 'voices')).sort(), CLIP_IDS.map((id) => id + '.mp3'));
  assert.strictEqual(r2.status, 0, r2.stderr);
  assert.ok(!fs.existsSync(path.join(NOBANK, 'voices.json')) && !fs.existsSync(path.join(NOBANK, 'voices')));
  // a listed clip that is missing fails the build
  const broken = path.join(TMP, 'pages-broken');
  fs.mkdirSync(path.join(broken, 'voices'), { recursive: true });
  fs.writeFileSync(path.join(broken, 'voices.json'), JSON.stringify(CLIP_IDS));
  const b = build('--out', path.join(TMP, 'out-novoice'), '--lines', SAMPLE, '--voices', path.join(broken, 'voices.json'));
  assert.strictEqual(b.status, 1);
  assert.match(b.stderr, /clip is missing/);
});

test('with no line bank the build still succeeds and warns once (R13)', () => {
  assert.strictEqual(r2.status, 0, r2.stderr);
  assert.ok(!fs.existsSync(path.join(NOBANK, 'lines.json')));
  assert.strictEqual(r2.stderr.trim().split('\n').filter((l) => /warning/.test(l)).length, 1);
});

test('nothing private, no calendar date and no machine path in the output (R2)', () => {
  for (const out of [OUT, NOBANK]) for (const f of walk(out)) {
    assert.doesNotMatch(f, /^(data|media|docs|\.kiro|node_modules)\/|(^|\/)\.env/, f);
    if (!/\.(html|js|css|json)$|_headers$/.test(f)) continue;
    const text = fs.readFileSync(path.join(out, f), 'utf8');
    assert.doesNotMatch(text, /\b20\d\d-[01]\d-[0-3]\d\b|\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? \d{1,2},? 20\d\d\b/, f + ' has a date');
    for (const p of [ROOT, os.homedir(), '/home/']) assert.ok(!text.includes(p), f + ' has a machine path');
  }
});

test('the rules engine is copied byte for byte (R3)', () => {
  assert.ok(fs.readFileSync(path.join(OUT, 'mystery.js')).equals(fs.readFileSync(path.join(ROOT, 'server', 'mystery.js'))));
});

test('the out index.html loads boot.js, and every file it loads exists (R4)', () => {
  const html = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');
  assert.match(html, /<script type="module" src="boot\.js"><\/script>/);
  assert.doesNotMatch(html, /<script src="app\.js/);
  const srcs = [...html.matchAll(/\b(?:src|href)="([^"]+)"/g)].map((m) => m[1]).filter((u) => !/^(https?:|data:|\/\/)/.test(u));
  for (const u of srcs) assert.ok(fs.existsSync(path.join(OUT, u.split(/[?#]/)[0])), u + ' missing');
  assert.match(fs.readFileSync(path.join(OUT, 'boot.js'), 'utf8'), /import '\.\/local\.js'[\s\S]*src = 'app\.js'/);
});

test('the build fails when a file the page loads is missing (R4)', () => {
  const web = path.join(TMP, 'web-broken');
  fs.cpSync(path.join(ROOT, 'web'), web, { recursive: true });
  fs.rmSync(path.join(web, 'style.css'));
  const b = build('--out', path.join(TMP, 'out-broken'), '--web', web, '--lines', SAMPLE);
  assert.strictEqual(b.status, 1);
  assert.match(b.stderr, /style\.css/);
});

test('the build will not write over a folder that is not an earlier build', () => {
  const other = path.join(TMP, 'other');
  fs.mkdirSync(other); fs.writeFileSync(path.join(other, 'keep.txt'), 'mine');
  const b = build('--out', other, '--lines', SAMPLE);
  assert.strictEqual(b.status, 1);
  assert.strictEqual(fs.readFileSync(path.join(other, 'keep.txt'), 'utf8'), 'mine');
});

test('web/index.html itself is unchanged by the build', () => {
  assert.match(fs.readFileSync(path.join(ROOT, 'web', 'index.html'), 'utf8'), /<script src="app\.js[^"]*"><\/script>/);
});

test('the static wording: lines written ahead of time by Kiro, the repo runs the agents live (R15)', () => {
  const html = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');
  const fine = /<p class="fine">([^<]*)<\/p>/.exec(html)[1], foot = /<footer class="minds-foot">([^<]*)<\/footer>/.exec(html)[1];
  for (const t of [fine, foot]) {
    assert.match(t, /on this page the minds' lines were written ahead of time by Kiro agents/i);
    assert.match(t, /IT plays the engine's best plan/);
    assert.match(t, /the repo runs the agents live/i);
    assert.doesNotMatch(t, /are Kiro agents|live on this page/i);
  }
  // with no bank the page does not claim Kiro wrote the lines
  const plain = fs.readFileSync(path.join(NOBANK, 'index.html'), 'utf8');
  assert.doesNotMatch(plain, /written ahead of time by Kiro/);
  assert.doesNotMatch(/<footer class="minds-foot">([^<]*)<\/footer>/.exec(plain)[1], /are Kiro agents|live on this page/i);
});

test('no file in the output opens a websocket outside the window.DaemonLocal choice (R19)', () => {
  for (const f of walk(OUT).filter((f) => f.endsWith('.js'))) {
    const text = fs.readFileSync(path.join(OUT, f), 'utf8');
    const all = text.match(/new WebSocket\b/g) || [];
    const chosen = text.match(/window\.DaemonLocal \? window\.DaemonLocal\(\) : new WebSocket\(/g) || [];
    assert.strictEqual(all.length, chosen.length, f + ' opens a websocket outside the DaemonLocal choice');
    if (f === 'app.js') {
      assert.match(text, /function playVoice\(id[^)]*\) \{ if \(!id\b/, 'app.js must fetch no voice when a message has no voice id (R8)');
      // the only voice request on the static page is a static clip under voices/ (R5, R24)
      assert.match(text, /fetch\(window\.DaemonLocal \? 'voices\/' \+ id \+ '\.mp3' : '\/tts\/' \+ id\)/);
      assert.strictEqual((text.match(/\/tts\//g) || []).length, 1, 'app.js asks /tts/ outside the DaemonLocal choice');
      continue;
    }
    assert.strictEqual(all.length, 0, f);
    assert.doesNotMatch(text, /fetch\(\s*['"`]\/(tts|status)/, f + ' asks the server for game state');
  }
});
