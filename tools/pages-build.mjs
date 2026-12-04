#!/usr/bin/env node
// Build the static DAEMON for Cloudflare Pages (spec: .kiro/specs/daemon-pages/, requirements 1 to 4 and 15).
//   node tools/pages-build.mjs [--out <dir>] [--lines <lines.json>] [--voices <voices.json>] [--web <dir>]
//   (defaults: out dist/, lines deploy/pages/lines.json, voices deploy/pages/voices.json with its clips in the voices/
//   folder beside it, web web/; --web is for the build's own test)
// Copies web/, server/mystery.js (byte for byte), deploy/pages/{local.js, boot.js, _headers}, the line bank and the
// voice clips when they exist (requirement 25), then
// rewrites only the out folder's index.html: app.js is loaded through boot.js, and the fine print and the footer say
// how this page's minds speak. Exit 1 if a file the page loads is missing, or a date or machine path was written.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const OUT = path.resolve(arg('--out') || path.join(ROOT, 'dist'));
const LINES = path.resolve(arg('--lines') || path.join(ROOT, 'deploy/pages/lines.json'));
const WEB = path.resolve(arg('--web') || path.join(ROOT, 'web'));
const VOICES = path.resolve(arg('--voices') || path.join(ROOT, 'deploy/pages/voices.json'));
const shown = OUT.startsWith(ROOT + path.sep) ? path.relative(ROOT, OUT) : OUT;
const fail = (why) => { console.error('pages-build: ' + why); process.exit(1); };

// only write into an empty folder or an earlier build of this site, never over anything else
if (fs.existsSync(OUT) && fs.readdirSync(OUT).length) {
  const ours = ['index.html', 'mystery.js', 'local.js', 'boot.js'].every((f) => fs.existsSync(path.join(OUT, f)));
  if (!ours || OUT === ROOT || ROOT.startsWith(OUT + path.sep)) fail(`${shown} is not empty and is not an earlier pages build; not touching it`);
  fs.rmSync(OUT, { recursive: true });
}
fs.mkdirSync(OUT, { recursive: true });

// web/ (no dotfiles), the frozen engine, the browser host
fs.cpSync(WEB, OUT, { recursive: true, filter: (src) => !path.basename(src).startsWith('.') });
fs.copyFileSync(path.join(ROOT, 'server/mystery.js'), path.join(OUT, 'mystery.js'));
if (!fs.readFileSync(path.join(OUT, 'mystery.js')).equals(fs.readFileSync(path.join(ROOT, 'server/mystery.js')))) fail('mystery.js is not a byte-for-byte copy');
for (const f of ['local.js', 'boot.js', '_headers']) fs.copyFileSync(path.join(ROOT, 'deploy/pages', f), path.join(OUT, f));
const bank = fs.existsSync(LINES);
if (bank) fs.copyFileSync(LINES, path.join(OUT, 'lines.json'));
else console.warn('pages-build: warning: no line bank (run tools/make-lines.mjs); the minds will speak the offline fallback lines');
// the voice clips (made by tools/make-voices.mjs); without them the page is silent, as before
let clips = 0;
if (fs.existsSync(VOICES)) {
  let ids; try { ids = JSON.parse(fs.readFileSync(VOICES, 'utf8')); } catch { fail('voices.json is not valid JSON'); }
  if (!Array.isArray(ids) || !ids.every((id) => typeof id === 'string' && /^[0-9a-f]{24}$/.test(id))) fail('voices.json is not a list of clip ids');
  const dir = path.join(path.dirname(VOICES), 'voices');
  fs.mkdirSync(path.join(OUT, 'voices'));
  for (const id of ids) {
    const f = path.join(dir, id + '.mp3');
    if (!fs.existsSync(f)) fail(`voices.json lists ${id}, whose clip is missing from voices/`);
    fs.copyFileSync(f, path.join(OUT, 'voices', id + '.mp3'));
  }
  fs.copyFileSync(VOICES, path.join(OUT, 'voices.json'));
  clips = ids.length;
}

// the out folder's index.html: boot.js instead of app.js, and this page's own wording (requirement 15)
const FINE = bank
  ? "Prototype · seven simulated Galileo machines · on this page the minds' lines were written ahead of time by Kiro agents and IT plays the engine's best plan · the repo runs the agents live · headphones"
  : "Prototype · seven simulated Galileo machines · on this page the minds speak the engine's plain facts and IT plays the engine's best plan · the repo runs the Kiro agents live · headphones";
const FOOT = bank
  ? "On this page the minds' lines were written ahead of time by Kiro agents (daemon-it, daemon-board), and IT plays the engine's best plan. The repo runs the agents live."
  : "On this page the minds speak the engine's plain facts, and IT plays the engine's best plan. The repo runs the Kiro agents (daemon-it, daemon-board) live.";
let html = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');
const swap = (re, to, what) => { if (!re.test(html)) fail(`index.html: ${what} not found`); html = html.replace(re, to); };
swap(/<script src="app\.js[^"]*"><\/script>/, '<script type="module" src="boot.js"></script>', 'the app.js script tag');
swap(/(<p class="fine">)[^<]*(<\/p>)/, `$1${FINE}$2`, 'the fine print');
swap(/(<footer class="minds-foot">)[^<]*(<\/footer>)/, `$1${FOOT}$2`, 'the footer');
fs.writeFileSync(path.join(OUT, 'index.html'), html);

// every local file the page loads must be there (requirement 4)
const local = (u) => !/^(https?:|data:|\/\/|#|mailto:)/.test(u);
const loads = [...html.matchAll(/<(?:script|link|img|source|audio|video)\b[^>]*\b(?:src|href)="([^"]+)"/g)].map((m) => m[1]).filter(local);
loads.push('app.js', 'mystery.js');                        // boot.js loads app.js; local.js imports mystery.js
for (const u of loads) {
  const f = u.split(/[?#]/)[0].replace(/^\//, '');
  if (f.includes('..') || !fs.existsSync(path.join(OUT, f))) fail(`index.html loads ${u}, which is missing from the out folder`);
}

// list what was written; no calendar date and no machine path in any text file (requirement 2)
const files = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else files.push(p); } })(OUT);
const DATE = /\b(?:19|20)\d\d-[01]\d-[0-3]\d\b|\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? \d{1,2}(?:st|nd|rd|th)?,? (?:19|20)\d\d\b/;
const PATHS = [ROOT, os.homedir(), '/home/', '/Users/', 'C:\\'];
for (const p of files) {
  if (!/\.(html|js|mjs|css|json|txt|svg)$|_headers$/.test(p)) continue;
  const text = fs.readFileSync(p, 'utf8'), rel = path.relative(OUT, p);
  if (DATE.test(text)) fail(`${rel} contains a calendar date: ${DATE.exec(text)[0]}`);
  for (const bad of PATHS) if (bad && text.includes(bad)) fail(`${rel} contains a machine path`);
}
console.log(`pages-build: wrote ${files.length} files to ${shown}${bank ? '' : ' (no line bank)'}, ${clips ? clips + ' voice clips' : 'no voices'}`);
for (const p of files.sort()) console.log(`  ${path.relative(OUT, p)}  ${fs.statSync(p).size} B`);
