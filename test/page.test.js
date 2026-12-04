// Static checks for the page in web/ served at / (spec: .kiro/specs/daemon-page/). No server, no browser.
import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'web');
const read = (f) => fs.readFileSync(path.join(WEB, f), 'utf8');
const html = read('index.html');
const app = read('app.js');
const css = read('style.css');
const local = (u) => !/^(https?:|data:|\/\/)/.test(u);
const fileOf = (u) => u.split(/[?#]/)[0];

function attrs(re) { const out = []; let m; while ((m = re.exec(html))) out.push(m[1]); return out; }
const sheets = attrs(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"/g).filter(local);
const scripts = attrs(/<script\b[^>]*src="([^"]+)"/g).filter(local);

test('index.html loads style.css and app.js', () => {
  assert.deepStrictEqual(sheets.map(fileOf), ['style.css']);
  assert.deepStrictEqual(scripts.map(fileOf), ['app.js']);
});

test('every local stylesheet and script in index.html exists in web/', () => {
  for (const u of sheets.concat(scripts)) {
    const f = fileOf(u).replace(/^\//, '');
    assert.ok(!f.includes('..'), u + ' climbs out of web/');
    assert.ok(fs.existsSync(path.join(WEB, f)), u + ' is missing from web/');
  }
});

test('no sub-folder paths left in the page', () => {
  for (const [name, text] of [['index.html', html], ['app.js', app], ['style.css', css]])
    for (const bad of ['/archive/', '/mystery/', '../']) assert.ok(!text.includes(bad), `${name} contains "${bad}"`);
});

test('font files referenced by the page exist in web/fonts', () => {
  const refs = [...(html + css).matchAll(/fonts\/([\w.-]+\.woff2?)/g)].map((m) => m[1]);
  for (const f of refs) assert.ok(fs.existsSync(path.join(WEB, 'fonts', f)), f + ' is missing from web/fonts');
});

test('app.js opens the websocket at /ws on location.host', () => {
  const m = /new WebSocket\(([^;]+)\);/.exec(app);
  assert.ok(m, 'no new WebSocket(...) in app.js');
  assert.match(m[1], /location\.host\s*\+\s*'\/ws'/);
  assert.match(m[1], /'wss'/);
  assert.doesNotMatch(m[1], /location\.pathname|\.\.\//);
});

test('index.html does not say Claude or Sonnet powers the minds', () => {
  for (const bad of ['Claude', 'Sonnet']) assert.ok(!html.includes(bad), `index.html contains "${bad}"`);
});
