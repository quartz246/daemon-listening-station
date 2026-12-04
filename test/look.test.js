// Static checks for the look of the page (spec: .kiro/specs/daemon-look/, requirement 24). No server, no browser.
import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'web');
const read = (f) => fs.readFileSync(path.join(WEB, f), 'utf8');
const html = read('index.html');
const app = read('app.js');
const css = read('style.css').replace(/\/\*[\s\S]*?\*\//g, '');

const htmlIds = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));

test('every id that app.js looks up with $(\'#…\') or show(\'#…\') exists in index.html', () => {
  const used = new Set([...app.matchAll(/(?:\$|show)\('#([\w-]+)'\)/g)].map((m) => m[1]));
  assert.ok(used.size > 20, 'found only ' + used.size + ' lookups: the pattern no longer matches app.js');
  const missing = [...used].filter((id) => !htmlIds.has(id));
  assert.deepStrictEqual(missing, [], 'ids used by app.js but missing from index.html');
});

// the smallest px size a font-size value can reach: a clamp() by its minimum, otherwise every px length in it
function minPx(value) {
  const v = value.trim();
  const clamp = /^clamp\(\s*([^,]+),/.exec(v);
  if (clamp) {
    const m = /^([\d.]+)px$/.exec(clamp[1].trim());
    assert.ok(m, `clamp() minimum must be in px: font-size: ${v}`);
    return +m[1];
  }
  const px = [...v.matchAll(/([\d.]+)px/g)].map((m) => +m[1]);
  return px.length ? Math.min(...px) : Infinity;
}

test('style.css has no font-size below 13px, clamp() minimums included', () => {
  const decls = [...css.matchAll(/font-size\s*:\s*([^;}]+)/g)].map((m) => m[1]);
  assert.ok(decls.length > 40, 'found only ' + decls.length + ' font-size declarations');
  const small = decls.filter((v) => minPx(v) < 13);
  assert.deepStrictEqual(small, [], 'font sizes under 13px');
  // the font shorthand too
  const short = [...css.matchAll(/(?:^|[;{\s])font\s*:\s*([^;}]+)/g)].map((m) => m[1]).filter((v) => minPx(v) < 13);
  assert.deepStrictEqual(short, [], 'font shorthand under 13px');
});

test('style.css has a prefers-reduced-motion rule that stops the shake, the flash and the glitch', () => {
  const m = /@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)\s*\{([\s\S]*?)\n\}/.exec(css);
  assert.ok(m, 'no @media (prefers-reduced-motion: reduce) block');
  for (const sel of ['tremor', '#flash', '.glitch']) assert.ok(m[1].includes(sel), `the reduced-motion rule does not mention ${sel}`);
});

test('the .fine paragraph and footer.minds-foot exist (the static build rewrites their text)', () => {
  assert.match(html, /<p class="fine">[^<]*<\/p>/);
  assert.match(html, /<footer class="minds-foot">[^<]*<\/footer>/);
});

test('both maps use the board viewBox that drawMap draws in', () => {
  for (const id of ['map', 'night-map']) assert.match(html, new RegExp(`<svg id="${id}" viewBox="0 0 400 640"`), id);
});
