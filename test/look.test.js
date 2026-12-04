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

test('both maps use the board viewBox that drawMap draws in (0 0 400 580 since requirement 26)', () => {
  for (const id of ['map', 'night-map']) assert.match(html, new RegExp(`<svg id="${id}" viewBox="0 0 400 580"`), id);
});

// ---------- Run B: title, night, IT, the end (requirements 8 to 10, 21 to 23) ----------
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] }));
const decl = (sel, prop) => {
  const r = rules.filter((x) => x.sel === sel).map((x) => new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`).exec(x.body)).filter(Boolean);
  assert.ok(r.length, `no ${prop} on ${sel}`);
  return r[r.length - 1][1].trim();
};
const secs = (t) => (t.endsWith('ms') ? parseFloat(t) / 1000 : parseFloat(t));

test('the title keeps its own seven names and colours, the same as MINDS in server/mystery.js', async () => {
  const { MINDS } = await import('../server/mystery.js');
  const m = /const TITLE_MINDS = (\{[^;]+\});/.exec(app);
  assert.ok(m, 'no TITLE_MINDS constant in app.js');
  const tm = new Function('return ' + m[1])();
  assert.deepStrictEqual(Object.keys(tm).map(Number), Object.keys(MINDS).map(Number));
  for (const k of Object.keys(MINDS)) assert.deepStrictEqual(tm[k], [MINDS[k].name, MINDS[k].color], 'mind ' + k);
});

test('nothing on the title waits more than 0.8 s to appear, and Play is never hidden', () => {
  const title = /#title|\.title-wrap|\.kicker|\.story|\.steps|\.warn|#enter|\.fine/;
  for (const r of rules.filter((x) => title.test(x.sel))) {
    for (const m of r.body.matchAll(/(?:^|;)\s*animation\s*:\s*([^;]+)/g))
      for (const one of m[1].split(',')) {
        const times = [...one.matchAll(/(-?[\d.]+m?s)\b/g)].map((t) => secs(t[1]));
        assert.ok((times[1] || 0) <= 0.8, `${r.sel}: animation "${one.trim()}" starts after 0.8 s`);
      }
    const d = /(?:^|;)\s*animation-delay\s*:\s*([^;]+)/.exec(r.body);
    if (d) assert.ok(secs(d[1].trim()) <= 0.8, `${r.sel}: animation-delay ${d[1]}`);
    if (/#enter/.test(r.sel)) assert.doesNotMatch(r.body, /opacity\s*:\s*0(?![.\d])/, `${r.sel} hides Play`);
  }
});

test('the title scene draws at 30 frames a second at most and stops when the title is hidden', () => {
  const m = /\(function titleScene\(\) \{([\s\S]*?)\n  \}\)\(\);/.exec(app);
  assert.ok(m, 'no titleScene in app.js');
  assert.match(m[1], /FRAME = 1000 \/ 30/);
  assert.match(m[1], /if \(now - last < FRAME - 1\) return;/);
  assert.match(m[1], /if \(!T\.classList\.contains\('on'\)\) \{[^}]*return; \}/);
  assert.doesNotMatch(m[1], /setInterval|setTimeout|S\.minds|\bcolor\(|\bname\(/, 'the title scene must not depend on the hello message or run on a timer');
});

test('night, IT and end screens use the sizes the spec asks for', () => {
  assert.ok(minPx(decl('.term', 'font-size')) >= 18, 'night terminal lines under 18px');
  assert.ok(minPx(decl('#it-text', 'font-size')) >= 34, "IT's line under 34px");
  assert.ok(minPx(decl('.tap-on', 'font-size')) >= 16, '"tap to go on" under 16px');
  for (const p of ['min-width', 'height']) assert.ok(minPx(decl('table.nb th, table.nb td', p)) >= 22, `end table cells: ${p} under 22px`);
  assert.match(html, /<canvas id="end-board"/);
  assert.match(app, /boardArt\(x, bx, by, bw, bh, \{ color: col, color2: mask/, 'the end screen draws IT\'s board with boardArt');
});

// ---------- Run C: after the screenshots, and the owner's orders (requirements 25 to 36) ----------
const pageText = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]*>/g, ' ');
const evalConst = (nameOf) => { const m = new RegExp(`const ${nameOf} = ([^;]+);`).exec(app); assert.ok(m, `no ${nameOf} in app.js`); return new Function('return ' + m[1])(); };

test('no "door" a player can read: not in the page, and none of the removed door texts in app.js (R25)', () => {
  assert.doesNotMatch(pageText, /door/i, 'index.html text');
  for (const m of html.matchAll(/\b(?:title|aria-label|alt|placeholder)="([^"]*)"/g)) assert.doesNotMatch(m[1], /door/i, 'index.html attribute');
  for (const bad of [/BY THE DOOR/, /'DOOR'/, /door opens/i, /m-door/, /door-line/]) assert.doesNotMatch(app, bad);
  assert.doesNotMatch(css, /\.m-door|door-line/);
  assert.match(app, /spec\.eye === 0 \? 'YOUR CAMERA' :/, 'the monitor calls it YOUR CAMERA');
});

test('the seven machines fill the map: no empty band at the bottom of the viewBox (R26)', () => {
  const POS = evalConst('POS');
  const bottom = Math.max(...Object.values(POS).map((p) => p[1])) + 50 + 9;   // the lowest board, and its shelf under it
  assert.ok(bottom <= 580 && 580 - bottom <= 20, `lowest shelf ends at ${bottom} of 580`);
  assert.match(html, /<svg id="map" viewBox="0 0 400 580" preserveAspectRatio="xMidYMin meet"/);
  assert.match(decl('#night-map', 'aspect-ratio'), /^400 \/ 580$/);
});

test('the machine your camera films gets a 🎯 YOUR CAMERA badge at 13 px or more on screen (R27)', () => {
  assert.match(app, /textContent = '🎯 YOUR CAMERA'/);
  assert.match(app, /interactive && S\.watch && alive\(S\.watch\) \? boards\.querySelector/);
  const units = minPx(decl('.cam-mark', 'font-size'));
  // the map's 400 units across: 24vw at 1440 less the panel's padding and border; 390 less the page's and the panel's
  for (const [w, label] of [[0.24 * 1440 - 18, '1440x900'], [390 - 32 - 18, '390x844']])
    assert.ok(units * w / 400 >= 13, `"YOUR CAMERA" is ${(units * w / 400).toFixed(1)} px at ${label}`);
});

const FOUR = [
  '💡 <b>Light ON</b> when someone was erased = that mind was at home. <b>Not IT.</b>',
  '🌙 <b>Light OFF</b> = asleep… or IT, out of its machine.',
  '📼 Watch <b>3 videos</b> each morning. Tick the minds that are <b>not IT</b>.',
  '🤥 <b>IT lies</b>, and learns a new trick each night. When you are sure, press <b>I know who IT is!</b>',
];
test('How to play lists exactly the four lines at 18 px or more, then the quiet line, then the tricks (R28)', () => {
  const m = /<ol class="help-list">([\s\S]*?)<\/ol>/.exec(app);
  assert.ok(m, 'no help list in app.js');
  assert.deepStrictEqual([...m[1].matchAll(/<li>([\s\S]*?)<\/li>/g)].map((x) => x[1].trim()), FOUR);
  assert.match(app, /<\/ol>\s*<p class="help-quiet">Only two minds left = IT wins\.<\/p>\s*\$\{tr\.length \? `<h3>IT's tricks so far<\/h3>/);
  assert.ok(minPx(decl('.help-list', 'font-size')) >= 18, 'help lines under 18px');
});

test('the four title cards say the same four sentences with the same icons (R29)', () => {
  const m = /<ol class="steps">([\s\S]*?)<\/ol>/.exec(html);
  assert.ok(m, 'no title cards');
  const cards = [...m[1].matchAll(/<li><span class="ic">([^<]+)<\/span><span>([\s\S]*?)<\/span><\/li>/g)].map((x) => x[1] + ' ' + x[2]);
  assert.deepStrictEqual(cards, FOUR);
});

test('the map hint and the suspects heading are short (R30)', () => {
  assert.match(html, /<svg id="map"[^>]*><\/svg>\s*<p class="hint">Tap a machine to look through its camera\.<\/p>/);
  assert.match(html, /<h3>Suspects <small>tick who is not IT<\/small><\/h3>/);
});

test('the wide shot: its two display lines at the top, every name above 78% of the picture and off the other boards (R31)', () => {
  assert.match(app, /c\.fillText\('THE AISLE · LIVE', 28 \* s, y1\)/);
  assert.match(app, /c\.fillText\('TAP A MACHINE TO LOOK THROUGH ITS CAMERA', 28 \* s, y2\)/);
  const dw = /function drawWide\([\s\S]*?\n  \}/.exec(app)[0];
  assert.match(dw, /if \(!on\) caption\(c, 'ERASED', cx, ty \+ pe \* 1\.1, pe,/, 'ERASED under the name');
  assert.doesNotMatch(dw, /fillRect/, 'no strike through the name');
  assert.match(app, /MON\.minPx = Math\.min\(40,/, 'the canvas font floor is 40 px at most');
  // the worst case: the 40 px floor, 0.43 em a letter (VT323 is 0.40, its sized fallback about 0.42), the name and ERASED under it
  const W = 960, H = 600, EM = 0.43, NAMES = { 1: 'RUBY', 2: 'AMBER', 3: 'SUNNY', 4: 'MOSS', 5: 'MINT', 6: 'SKY', 7: 'PLUM' };
  const boards = evalConst('WIDE').map(([m, fx, fy, b]) => { const h = b * 150 / 230; return { m, b, cx: W * fx, x: W * fx - b / 2, y: H * fy - h / 2, w: b, h, by: H * fy + h / 2 + 13 * (b / 230) * 1.4 }; });
  assert.strictEqual(boards.length, 7);
  for (const B of boards) {
    const px = Math.max(20, 30 * B.b / 200, 40), pe = Math.round(px * 0.8), nb = B.by + px, eb = nb + pe * 1.1;
    assert.ok(eb + 0.1 * pe <= 0.78 * H, `${NAMES[B.m]}: its words end at ${(eb + 0.1 * pe).toFixed(1)} of ${H}`);
    for (const [w, top, bot] of [[NAMES[B.m].length * EM * px, nb - 0.8 * px, nb + 0.1 * px], [6 * EM * pe, eb - 0.8 * pe, eb + 0.1 * pe]])
      for (const O of boards) if (O !== B) {
        const ox = Math.min(B.cx + w / 2, O.x + O.w) - Math.max(B.cx - w / 2, O.x), oy = Math.min(bot, O.y + O.h) - Math.max(top, O.y);
        assert.ok(ox <= 0 || oy <= 0, `${NAMES[B.m]}'s words cover ${NAMES[O.m]}'s board`);
      }
  }
});

test('the map: ERASED on its own line under the struck name; the map at the top of its panel (R32, R33)', () => {
  assert.match(app, /el\('text', \{ x: 11, y: 72, class: 'gone-mark' \}, g\); c\.textContent = 'ERASED';/);
  assert.match(app, /el\('text', \{ x: 11, y: 45, class: 'm-name'/);
  assert.strictEqual(decl('.map-panel', 'flex'), '0 1 auto');
  const base = rules.find((x) => x.sel === '#map');   // the wide-screen rule; a phone stacks the map with flex: none
  assert.match(base.body, /(?:^|;)\s*flex:\s*0 1 auto\s*(?:;|$)/);
  assert.match(base.body, /aspect-ratio:\s*400 \/ 580/);
});

test('a camera view draws its boards 25% larger, and its words end above 78% of the picture at 1440x900 (R34)', () => {
  const m = /bw = (\d+) \* s, bh = (\d+) \* s, x = cx - bw \/ 2, y = H \* ([\d.]+) - bh \/ 2;/.exec(app);
  assert.ok(m, 'drawBoard size line not found');
  const [bw, bh, fy] = [+m[1], +m[2], +m[3]];
  assert.ok(Math.abs(bw / 260 - 1.25) < 0.01 && Math.abs(bh / 170 - 1.25) < 0.01, `boards ${bw}x${bh}`);
  // at 1440x900 the canvas font floor is about 21 px, under the 24, 28 and 22 px the words ask for
  const end = 600 * fy + bh / 2 + 14 + 24 + 28 * 1.1 + 22 * 1.15 + 22 * 0.1;
  assert.ok(end <= 0.78 * 600, `the words end at ${end.toFixed(1)} of 600`);
});

test('every font variable has a local fallback and no Courier; VT323 falls back to a face sized to its width (R35)', () => {
  const v = (n) => { const m = new RegExp(`${n}\\s*:\\s*([^;]+);`).exec(css); assert.ok(m, n); return m[1]; };
  for (const n of ['--serif', '--sc']) assert.match(v(n), /Georgia/, n);
  for (const n of ['--type', '--vt']) assert.match(v(n), /ui-monospace, 'Cascadia Mono', Menlo, Consolas/, n);
  for (const n of ['--serif', '--sc', '--type', '--vt']) assert.doesNotMatch(v(n), /Courier/, n);
  assert.match(v('--vt'), /^'VT323', 'VT323 Fallback',/);
  const ff = /@font-face\s*\{([^}]*font-family:\s*'VT323 Fallback'[^}]*)\}/.exec(css);
  assert.ok(ff, "no @font-face for 'VT323 Fallback'");
  assert.match(ff[1], /size-adjust:\s*70%/);
  assert.match(ff[1], /src:\s*local\(/);
  assert.doesNotMatch(ff[1], /url\(/, 'the fallback downloads nothing');
  assert.doesNotMatch(app, /px VT323, monospace/, 'canvas text without the fallback');
  assert.match(app, /const CVT = 'VT323, "VT323 Fallback", monospace';/);
});

// ---------- Run D: the second screenshots (requirements 37 to 45) ----------
const media = (q) => { const m = new RegExp(`@media \\(${q.replace(/[()]/g, '\\$&')}\\) \\{([\\s\\S]*?)\\n\\}`).exec(css); assert.ok(m, `no @media (${q}) block`); return m[1]; };

test('the title keeps only the kicker, the logo, two story lines, the four cards, Play and the fine print (R39)', () => {
  assert.doesNotMatch(html, /Seven minds live inside seven old machines/);
  assert.doesNotMatch(html, /class="warn"/);
  assert.doesNotMatch(css, /\.warn\b/);
  assert.doesNotMatch(css, /\.story p:first-child/, 'a rule that hides the first story line would now hide "One of them…"');
  const story = /<div class="story">([\s\S]*?)<\/div>/.exec(html)[1];
  assert.deepStrictEqual([...story.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)].map((m) => m[1]), [
    'One of them is not itself any more. <em>It is IT.</em>',
    'Every night IT sneaks out and erases one mind. Find IT before only two are left.',
  ]);
  for (const re of [/<p class="kicker">/, /<h1 class="glitch" data-text="DAEMON">DAEMON<\/h1>/, /<ol class="steps">/, /<button id="enter" class="big">Play<\/button>/, /<p class="fine">/]) assert.match(html, re);
});

test('the words have a soft scrim to 80% of --ink and no box; the cards are solid (R37, R38)', () => {
  assert.match(css, /--ink:\s*#070b0d/);
  const scrims = rules.filter((x) => x.sel === '.title-wrap::before');
  assert.ok(scrims.length >= 1, 'no scrim');
  for (const r of scrims) {
    assert.match(r.body, /background:\s*linear-gradient\([^;]*rgba\(7,\s*11,\s*13,\s*\.8\)/, 'the scrim reaches 80% of --ink');
    assert.match(r.body, /rgba\(7,\s*11,\s*13,\s*(?:0|\.4)\)/, 'the scrim fades out');
    assert.doesNotMatch(r.body, /border|box-shadow/, 'no hard box');
  }
  const card = decl('.steps li', 'background');
  assert.doesNotMatch(card, /rgba|transparent/, `the cards are not solid: ${card}`);
});

// titleLayout is pure: run it for the sizes of the screenshots, with a range of logo and column positions
const titleLayout = new Function('return ' + /function titleLayout\(W, H, col, logo, wide\) \{[\s\S]*?\n  \}/.exec(app)[0])();
const WIDE_T = evalConst('WIDE');
const barOf = (B) => { const u = B.w / 230; return { x0: B.x + 14 * u, x1: B.x + 178 * u, y0: B.y + 12 * u, y1: B.y + 30 * u }; };
const hits = (a, b) => a.x < b.right && a.x + a.w > b.left && a.y < b.bottom && a.y + a.h > b.top;
// the part of [a, b] not covered by any of the intervals in cut
const leftOver = (a, b, cut) => {
  let parts = [[a, b]];
  for (const [c0, c1] of cut) parts = parts.flatMap(([p0, p1]) => [[p0, Math.min(p1, c0)], [Math.max(p0, c1), p1]]).filter(([p0, p1]) => p1 > p0);
  return parts.reduce((n, [p0, p1]) => n + p1 - p0, 0);
};

test('the title scene frames the column: front boards at the edges, low; the vanishing point under the logo; every light outside the words (R38, R40)', () => {
  let runs = 0;
  for (const [W, H] of [[1440, 900], [1280, 720]]) for (const lb of [0.24, 0.3, 0.36]) for (const lw of [0.3, 0.42]) for (const cb of [0.35, 0.5]) {
    const col = { left: (W - 820) / 2, right: (W + 820) / 2, top: H * (lb - 0.17), bottom: Math.min(H * 0.95, H * (lb + cb)) };
    const logo = { left: W * (0.5 - lw / 2), right: W * (0.5 + lw / 2), top: H * (lb - 0.12), bottom: H * lb };
    const at = `${W}x${H}, logo bottom ${lb}, logo width ${lw}, column bottom ${col.bottom.toFixed(0)}`;
    const L = titleLayout(W, H, col, logo, WIDE_T), by = (m) => L.boards.find((B) => B.m === m);
    assert.strictEqual(L.band, 0, at + ': the wide layout');
    assert.deepStrictEqual(L.boards.map((B) => B.m).sort(), [1, 2, 3, 4, 5, 6, 7], at);
    // the front boards at the far left and right edges, in the lower third
    const [ruby, amber] = [by(1), by(2)];
    assert.ok(ruby.x <= 0.04 * W && amber.x + amber.w >= 0.96 * W, at + ': front boards not at the edges');
    for (const B of [ruby, amber]) assert.ok(B.y >= H * 2 / 3 && B.y + B.h <= H, at + `: board ${B.m} is not in the lower third`);
    // the vanishing point below the logo, inside the column's height (behind the scrim); the floor row lies on its lines
    assert.ok(L.vp.y > logo.bottom && L.vp.y < col.bottom && L.vp.x === W / 2, at + ': vanishing point ' + JSON.stringify(L.vp));
    for (const [b, fr] of [[3, 1], [4, 2]]) {
      const B = by(b), F = by(fr), kx = (B.x + B.w / 2 - L.vp.x) / (F.x + F.w / 2 - L.vp.x), ky = (B.y + B.h / 2 - L.vp.y) / (F.y + F.h / 2 - L.vp.y);
      assert.ok(Math.abs(kx - ky) < 0.01 && Math.abs(kx - B.w / F.w) < 0.01 && kx < 1, at + `: board ${b} is not on the line from the vanishing point to board ${fr}`);
    }
    // no board on the logo; every light bar partly outside the column and not behind a nearer board
    L.boards.forEach((B, i) => {
      assert.ok(!hits(B, logo), at + `: board ${B.m} crosses the logo`);
      const bar = barOf(B), nearer = L.boards.slice(i + 1).filter((N) => N.y < bar.y1 && N.y + N.h > bar.y0).map((N) => [N.x, N.x + N.w]);
      const seen = leftOver(bar.x0, bar.x1, [[col.left, col.right], ...nearer]);
      assert.ok(seen >= 12, at + `: board ${B.m}'s light shows ${seen.toFixed(1)} px outside the words`);
      assert.ok(B.y >= 0, at + `: board ${B.m} is off the top`);
    });
    // the event only on boards wholly outside the column
    assert.ok(L.ev.length >= 2, at + ': no board for the event');
    for (const m of L.ev) { const B = by(m); assert.ok(B.x + B.w <= col.left || B.x >= col.right, at + `: event board ${m} is inside the column`); }
    runs++;
  }
  assert.strictEqual(runs, 24);
  // the scene picks the event's board from the layout
  assert.match(app, /const who = Lay\.ev\[Math\.floor\(t \/ CYCLE\) % Lay\.ev\.length\]/);
});

test('on a narrow screen the title scene sits in a band at the top, dimmer (R38)', () => {
  const W = 390, H = 844, col = { left: 16, right: 374, top: 12, bottom: 820 }, logo = { left: 80, right: 310, top: 40, bottom: 110 };
  const L = titleLayout(W, H, col, logo, WIDE_T);
  assert.ok(L.band >= 0.3 * H && L.band <= 0.45 * H, 'band ' + L.band);
  for (const B of L.boards) assert.ok(B.y >= 0 && B.y + B.h <= L.band && B.x >= 0 && B.x + B.w <= W, `board ${B.m} is outside the band`);
  assert.ok(L.ev.length >= 1);
  assert.match(app, /if \(Lay\.band\) \{[^}]*x\.fillStyle = 'rgba\(3,6,7,\.45\)'; x\.fillRect\(0, 0, W, RH\);/, 'the band is dimmed');
});

test('a short picture gets the subtitle as a strip under it: under 420 px, two to three lines, then it scrolls (R41)', () => {
  assert.match(app, /STRIP_BELOW = 420;/);
  assert.match(app, /monBox\.classList\.toggle\('strip', Math\.min\(h, w \* feed\.height \/ feed\.width\) < STRIP_BELOW\)/);
  assert.match(app, /new ResizeObserver\(fitStrip\)\.observe\(monBox\)/, 'measured on the frame, not the picture');
  const wide = media('min-width: 900px');
  const r = /\.monitor\.strip \.sub,[^{]*\{([^}]*)\}/.exec(wide);
  assert.ok(r, 'no strip rule for the subtitle from 900 px');
  assert.match(r[1], /position:\s*static/);
  assert.match(r[1], /max-height:\s*calc\(3 \* 1\.35em \+ \d+px\)/);
  assert.match(r[1], /overflow-y:\s*auto/);
  assert.match(r[1], /background:\s*#[0-9a-f]{6}\s*;/, 'a solid strip');
  assert.match(decl('.sub', 'line-height'), /^1\.35$/);
  assert.match(wide, /\.monitor\.strip #feed \{[^}]*flex:\s*1 1 0/);
});

test('the verdict buttons keep their words on one line from 1280 px up, at 16 px or more (R42)', () => {
  const base = rules.filter((x) => x.sel === '.verdict .big')[0];
  assert.match(base.body, /white-space:\s*nowrap/);
  assert.ok(minPx(/font-size:\s*([^;]+)/.exec(base.body)[1]) >= 16);
  assert.match(rules.filter((x) => x.sel === '.verdict')[0].body, /flex-wrap:\s*wrap/, 'they stack when they do not fit side by side');
});

test('the legend "What the lights mean": four rows, 15 px words, BLINKING from its night, hidden under 900 px (R43)', () => {
  const m = /<div id="legend" class="panel legend">\s*<h3>What the lights mean<\/h3>\s*<ul>([\s\S]*?)<\/ul>/.exec(html);
  assert.ok(m, 'no legend panel');
  const rows = [...m[1].matchAll(/<li([^>]*)><span class="lbar (\w+)"><\/span><span>([\s\S]*?)<\/span><\/li>/g)].map((x) => [x[1].trim(), x[2], x[3].replace(/<[^>]+>/g, '')]);
  assert.deepStrictEqual(rows, [
    ['', 'on', 'Light ON = at home'],
    ['', 'off', 'Light OFF = asleep, or IT'],
    ['id="legend-blink" hidden', 'blink', "BLINKING = broken bulb, or IT's trick"],
    ['', 'two', 'TWO colours = IT is there in a costume'],
  ]);
  assert.match(html, /<aside class="col left">\s*<div class="panel map-panel">[\s\S]*?<\/div>\s*<div id="legend"/, 'the legend sits under the map panel');
  for (const sel of ['.legend li', '.legend b']) assert.ok(minPx(decl(sel, 'font-size')) >= 15, sel);
  for (const k of ['on', 'off', 'blink', 'two']) assert.ok(rules.some((x) => x.sel === '.lbar.' + k), 'no drawn bar for ' + k);
  assert.match(media('max-width: 899px'), /\.legend \{ display: none; \}/);
  assert.match(app, /const U = S\.unlock \|\| \{ blind: 2, badBulbs: 3, puppet: 3 \}, hide = !\(S\.night >= Math\.min\(U\.badBulbs, U\.puppet\)\);/);
  assert.match(app, /legend\.classList\.toggle\('nofit', legend\.scrollHeight > legend\.clientHeight \+ 1\)/, 'hidden whole when it would be cut');
  assert.match(decl('.legend.nofit', 'display'), /^none$/);
});

test('the footer stays on one line from 900 px: 13 px, an ellipsis, the full text in its tooltip (R44)', () => {
  const r = /\.minds-foot \{([^}]*)\}/.exec(media('min-width: 900px'));
  assert.ok(r, 'no one-line footer rule from 900 px');
  for (const re of [/white-space:\s*nowrap/, /overflow:\s*hidden/, /text-overflow:\s*ellipsis/, /font-size:\s*13px/]) assert.match(r[1], re);
  assert.match(app, /foot\.title = foot\.textContent/);
});
