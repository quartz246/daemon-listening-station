# Design Document: daemon-look

## Overview

The look is built from three things: a small palette in CSS variables, one canvas board drawing (`boardArt`) used on every canvas, and an SVG map that draws the same parts so its machines stay clickable. Everything is drawn in the page: no image, video or font file was added. Canvas work is cached where it does not change (board bodies, glow sprites, the room's perspective, the scanlines), because the monitor redraws every animation frame and the eight wall tiles every 450 ms.

Design choices:
- **One board drawing.** The board is the face of the game. Drawing it once (`boardArt`) keeps the monitor, the wall, the title and the end screen the same, and a player learns its states once.
- **SVG for the map, canvas for pictures.** The map needs click targets, hover, CSS states and text that scales; the monitor needs glow, static and motion.
- **Pure layout functions.** `titleLayout` and the `WIDE` table are plain data and arithmetic, so `test/look.test.js` can run them for several screen sizes without a browser.
- **Measured on the frame.** The subtitle strip and the legend decide from their container's size, not their own, so they cannot switch themselves on and off.

## Architecture

```mermaid
flowchart TD
  RAF["frame() every animation frame"] --> DF[drawFeed: the monitor]
  RAF -->|every 450 ms| DFS[drawFeed small: 8 wall tiles]
  DF --> RM[drawRoom: cached perspective]
  DF --> DB[drawBoard: camera view]
  DF --> DW[drawWide: wide shot, WIDE table]
  DF --> OSD[osd: display lines]
  DB --> BA[boardArt]
  DW --> BA
  TS[titleScene, 30 fps, title only] --> TL[titleLayout]
  TS --> RM
  TS --> BA
  EB[endBoard, 30 fps, end only] --> BA
  BA --> BB[boardBody: cached per size and kind]
  BA --> GS[glowSprite: cached per colour]
  RA[renderAll] --> DM[drawMap: SVG]
  SN[startNight] --> DM
  RO1[ResizeObserver on .monitor] --> FS[fitStrip: .strip]
  RO2[ResizeObserver on #feed] --> FF[fitFeed: canvas font floor]
  RO3[ResizeObserver on the left column] --> FL[fitLegend: .nofit]
```

| File | What it holds |
|---|---|
| `web/index.html` | The screens (`#title`, `#game`, `#night`, `#end`), the modals, the legend, the static title cards, `.fine` and `footer.minds-foot`. Both maps declare `viewBox="0 0 400 580"`. Assets load with `?v=` numbers. |
| `web/style.css` | The palette, panels, buttons, the room grid and its breakpoints, the subtitle strip, the legend, the title column and scrim, the night, IT and end screens, the reduced-motion block, the `VT323 Fallback` face. |
| `web/app.js` | `boardArt` and its helpers, `drawFeed` and its modes, `WIDE`, `drawMap`, the wall, the deck, the suspects board, the helper line, How to play, `TITLE_MINDS`, `titleLayout`, `titleScene`, `startNight`, `endBoard`. |
| `test/look.test.js` | Static checks of the three files above. |

## Components and Interfaces

### `boardArt(c, x, y, w, h, o)`

Draws one board on a 2D canvas context. The board is designed in a 230×150 box; `u = w / 230` scales every part.

- `o.color`, `o.color2`: the light's colour, and the second colour for `two`.
- `o.state`: `on`, `off` (dark bar, body dimmed by 42%), `blink` (lit while `sin(t/53) + sin(t/131) + sin(t/17) > -0.6`, an uneven stutter), `two` (the bar in two halves), `gone` (grey-black body, a crack with a branch, no lens glint).
- `o.t`, `o.phase`: time and a per-mind phase for the breathing (brightness 0.86 to 1.0, fixed at 1 under reduced motion).
- `o.blind`: a red lens ring and red glow. `o.sel`: a mint frame round the board.
- `o.label`, `o.sub`, `o.labelColor`, `o.subColor`, `o.px`, `o.spx`, `o.maxW`: words under the board, wrapped by `caption()` to a second line rather than run into a neighbour.
- Returns `{ lit, ty }`: whether the bar is lit now, and the last baseline of the words.

Parts, in board units: the light bar at (14, 12), 164×18, with ten segment marks and a highlight; the lens at (205, 22), radius 15, with a status dot under it; chips at (26, 56) 60×48, (108, 58) 32×32 and (160, 68) 42×22; sixteen header pins along y 125; a USB socket at (208, 92); two mounting holes. The glow is a cached radial sprite drawn with `lighter` compositing, once wide (onto the board, shelf and floor) and once tight round the bar. `shelf()` and `pool()` draw the metal shelf and the pool of light on the floor.

### The monitor: `drawFeed(c, W, H, spec, t, small)`

`spec.mode` is `live`, `play` (a video), `shut` (asleep), `blind` (static), `nosignal` (erased), `pending` (loading), `standby` or `wide`. `liveSpec(null)` returns `wide` once the game has started. Each mode draws its picture, then static noise, tears (not under reduced motion, not on wall tiles), a rolling bar, the cached scanlines and vignette, and `osd()` unless `small`.

- `drawBoard`: a camera view. Boards are 325×212 (×`s = W/960`), centred at 0.43 H; one target is centred, two stand at 0.29 W and 0.71 W. Under each: "G<n> · NAME" at 24, the light word at 28, and for a video what it means at 22 (canvas px × `s`, with the floor below).
- `drawWide` and `WIDE`: `[mind, x share, y share, width]`, far to near: Plum (0.5, 0.235, 72), Mint (0.412, 0.31, 96), Sky (0.588, 0.31, 96), Sunny (0.295, 0.41, 140), Moss (0.705, 0.41, 140), Ruby (0.145, 0.51, 200), Amber (0.855, 0.51, 200). Names at `max(20, 30 × width / 200)`, with "ERASED" under an erased name at 0.8 of its size.
- `osd`: the display lines at the top left: a camera's name ("YOUR CAMERA" for the player's own), or "THE AISLE · LIVE" and the fading tap line for the wide shot; LIVE NOW, VIDEO or LOADING at the top right; the big centred line of `shut`, `blind`, `nosignal`, `standby`, `pending`.
- `fitFeed` sets `MON.minPx = min(40, 14 × 960 / shown width)`, the canvas font floor that keeps words at 14 CSS px; `fpx(n, s)` applies it.

### The map: `drawMap(svg, { interactive })`

Machines are 150×100 boards centred at `POS`: Plum (200, 70); Mint (89, 205), Sky (311, 205); Sunny (89, 355), Moss (311, 355); Ruby (89, 505), Amber (311, 505); each on a 166×7 shelf. The wall is one closed rectangle (4, 6, 392×568). Under the boards, every sight line is a faint dashed quadratic path (`.eye-line`); a blinded camera's lines are red (`.blinded`). Each board has a gradient body, traces, three chips, pins, a name label (21 units, `ink(m)`), its id "G<n>", a lens, and, when alive, a `.lamp` group (glow ellipse with `.breath`, the bar, its highlight). An erased board gets the strike line, a dark bar, a crack, and "ERASED" on its own label at y 72. "NOT IT" and "BLINDED" sit top right. In the room, each living board has a hidden `.beam` group (two blurred triangles at opacity 0.22 and two bright lines in its colour) shown while selected or hovered; the selected camera's own dashed lines are hidden so each pair has one line. The watched machine gets a `.cam-badge`: a gold rounded rect with "🎯 YOUR CAMERA" (18 units), its width fitted to the text when the browser can measure it.

### The room's controls

- Camera wall: eight `button.cam` tiles with a 192×120 canvas (`drawFeed` small) and a `.tag` (VT323 16 px) in `ink(m)`, "ERASED" or "STATIC" in pink.
- Deck: who is selected and what its camera sees; tape buttons (Watch, Watch again, Static, Point YOUR camera here); `#candles` with three 📼 at 28 px, `.vid.out` grey, at 30% and struck with a red bar.
- Suspects board: `table.sb`, rows 46 px high, `.cdot` 14 px, `.s-name` 18 px, `.mark-btn` 40 px high (filled mint when on), evidence chips `.mk` at 17 px, facts listed under the table.
- Helper line: `.coach`, `#fffaf0` on a dark gold gradient with a 6 px gold left edge, `clamp(18px, 1.3vw, 21px)`; each text starts with an icon (👉, ⏳, 📺, 😴, 🎭, 〰, 👀).
- Verdict: `.verdict` wraps; `.verdict .big` is 18 px, `.02em`, `nowrap`, 56 px high. `#accuse-btn.danger` is filled red when enabled; `#sleep-btn.quiet.ready` is filled gold and pulses when no videos are left.

### The subtitle strip: `fitStrip`

A `ResizeObserver` on `.monitor` sets `.strip` when `min(inner height, inner width × 600/960) < 420` (`STRIP_BELOW`). From 900 px wide, `.monitor.strip` is a column: the picture takes `flex: 1 1 0` and `#sub` is a static strip with a solid `#05080a` background, `min-height` two lines and `max-height` three (`line-height: 1.35`), `overflow-y: auto`.

### The legend: `renderLegend`, `fitLegend`

`#legend` is a panel under the map panel with four static rows; each `.lbar` is a 44×12 CSS span. `#legend-blink` is hidden until `S.night >= min(U.badBulbs, U.puppet)`, with `U = S.unlock || { blind: 2, badBulbs: 3, puppet: 3 }`. The panel has `flex: 0 1000 auto`, so it shrinks long before the map (`flex: 0 1 auto`); `fitLegend` adds `.nofit` (`display: none`) when its content is taller than its box.

### The title: `TITLE_MINDS`, `titleLayout`, `titleScene`

`TITLE_MINDS` holds the seven `[name, colour]` pairs, equal to `MINDS`. `titleLayout(W, H, col, logo, wide)` works in CSS px; `col` is the box of `.title-wrap` and `logo` the box of the h1's text (from a `Range`). It returns `{ boards, vp, band, ev }`:

- Wide (150 px or more each side): front boards Ruby and Amber, `b0 = min(300, 0.8 × band)` wide, centred `2.5% W + b0/2` from each edge at `min(0.78 H, H − 0.65 h0)`. The vanishing point is at the middle of the width, `0.3` of the way from the logo's bottom to the column's bottom (kept between `logo.bottom + 0.04 H` and `yLow − 0.12 H`). The back shelves are one step `f` toward it (0.62 to 0.86, the smallest that leaves light outside the column): Sunny, Mint and Plum stacked on the left, Moss and Sky on the right, rows 1.3 board heights apart. A board that would touch the logo moves sideways off it. `ev` lists the boards wholly outside the column.
- Narrow: the `WIDE` table in a band `clamp(0.3 H, logo.bottom + 0.06 H, 0.45 H)` high; `ev` is Ruby, Amber, Sunny and Moss.

`titleScene` runs on `requestAnimationFrame` at 30 frames a second at most (`FRAME = 1000 / 30`, 1 ms slack), only while `#title` has `.on`; when the game starts it frees its room cache and shrinks the canvas to 1×1. The canvas follows the window at no more than 1.5 pixels per CSS pixel and 1920×1440. `drawRoom` takes the vanishing point's height (default 0.36 H for the monitor) and returns its cache key, so the title frees its old picture. The event runs on a 6 s cycle: from 2.6 s the chosen light blinks, from 3.0 s it is off, from 3.1 s to 4.9 s `passer()` moves a soft black shape across it, and at 5.0 s it is back.

### Night, IT and the end

- `startNight`: `drawMap(#night-map, { interactive: false })`; every 400 ms one more `.lamp` goes to opacity 0.05, and once more than three are dark one returns; a terminal line every 900 ms, some in red.
- IT's layer `.it-layer`: black, a `::before` SVG noise at opacity 0.2 moving in steps, a `::after` of scanlines and a vignette. `#it-text` is VT323 `clamp(34px, 5vw, 64px)` with the red and mint split shadow, fading in (`itin`) and warping every 6 s (`itwarp`).
- `endBoard`: a 300×196 board on the 460×330 `#end-board` canvas at 30 frames a second while `#end` is shown; detective won: `gone` plus static clipped to the board, "IT IS STATIC NOW"; IT won: `two` with the last night's costume colour (or `on`), "IT IS STILL HERE". The nights follow as `.rv-night` panels with `table.nb` (cells 38×34 px, VT323 20 px, names in IM Fell 18 px).

## The visual system

### Palette (`:root` in `web/style.css`)

| Variable | Value | Use |
|---|---|---|
| `--ink` | `#070b0d` | page background |
| `--deep` | `#0d1518` | deep surfaces |
| `--panel` | `#111c20` | panels (with `--hi` top highlight and a soft outer shadow) |
| `--line` | `#2a3f43` | panel borders, rules |
| `--bone` | `#efe8d6` | text |
| `--dim` | `#a3b3ad` | secondary text, the dimmest text allowed |
| `--rot` | `#6ff0c8` | accent, focus ring, selection |
| `--rot2` | `#3aa98a` | accent borders |
| `--blood` | `#ff4d63` | danger, IT |
| `--gold` | `#e6c27a` | headings, the helper line's edge, the camera badge |
| `--hi` | `rgba(255, 255, 255, .06)` | the 1 px top highlight of panels |
| `--serif` | `'IM Fell English', Georgia, 'Iowan Old Style', 'Times New Roman', serif` | story and names |
| `--sc` | `'IM Fell English SC', 'IM Fell English', Georgia, …, serif` | headings, buttons |
| `--type` | `'Special Elite', ui-monospace, 'Cascadia Mono', Menlo, Consolas, 'DejaVu Sans Mono', monospace` | hints, fine print |
| `--vt` | `'VT323', 'VT323 Fallback', ui-monospace, 'Cascadia Mono', Menlo, Consolas, monospace` | screens, labels |

The body is a radial gradient from `#16292c` down to `--ink`. The grain is at opacity 0.035 and the vignette reaches `rgba(0,0,0,.55)`. Panels and buttons have 6 px corners; buttons are 40 px high or more. The seven mind colours come from `MINDS`: Ruby `#ff3b3b`, Amber `#ff9f1c`, Sunny `#ffe14d`, Moss `#3dff8a`, Mint `#2ec4ff`, Sky `#5b6cff`, Plum `#c45bff`. As text they go through `ink(m)` (each channel × 0.6 + 102).

Contrast, computed with the WCAG formula from these values (not measured on screen): `--bone` on `--panel` 14.2:1, `--dim` on `--panel` 7.9:1, the helper line 14.9:1, and the seven `ink()` names on `--panel` from 7.6:1 (Ruby) to 14.7:1 (Sunny).

### Layouts

The figures below are worked out from the CSS (page padding 16 px each side, 12 px gaps); they were not measured in a browser.

| | 1440×900 | 1280×720 | 390×844 |
|---|---|---|---|
| Room | three columns: 345.6 / 664 / 374.4 px (`minmax(300px, 24vw)`, `1fr`, `minmax(340px, 26vw)`) | three columns: 307.2 / 576.8 / 340 px | one column: helper, monitor, deck, wall, map, death card, suspects; the verdict in a fixed two-button bar |
| Map | about 328 px wide: machines about 123×82 px, names about 17 px, the badge about 14.7 px | about 289 px wide: machines about 108×72 px | about 340 px wide (at most 80vh high): machines about 127×85 px, the badge about 15 px |
| Monitor | picture at most about 401 px high, so the subtitle strip is on; canvas font floor about 21 px | picture at most about 347 px high; strip on | picture 16:10 in a column, subtitle under it; floor about 39 px |
| Camera wall | 8 tiles in a row | 8 tiles in a row (4 a row only from 900 to 1180 px) | 4 tiles a row |
| Legend | under the map | likely hidden by `.nofit`: the column is about 630 px high and the map panel alone about 510 | hidden |
| Footer | one line, ellipsis | one line, ellipsis | wraps, with 96 px under it for the verdict bar |
| Title | wide layout; four cards in a row | wide layout; four cards in a row | band layout; cards two by two; lighter scrim at the top |

## Data Models

The look keeps no data of its own beyond the game state `S` it reads (`S.minds`, `S.sees`, `S.alive`, `S.sel`, `S.watch`, `S.myMarks`, `S.deaths`, `S.notes`, `S.unlock`, `S.night`). Its constants:

- `POS`: map centres, `{ mind: [x, y] }` in the 400×580 viewBox.
- `WIDE`: the wide shot, `[[mind, x share, y share, board width at 960 px], …]`, far to near.
- `TITLE_MINDS`: `{ mind: [name, colour] }`, equal to `MINDS`.
- `STRIP_BELOW = 420`, `CVT = 'VT323, "VT323 Fallback", monospace'`.
- `titleLayout`'s result: `{ boards: [{ m, x, y, w, h }] far to near, vp: { x, y }, band (0 when wide), ev: [mind] }`.

## Error Handling

| Case | Behaviour |
|---|---|
| Google Fonts does not load | The local fallback stacks; VT323's fallback is a local monospace face at 70% size, so widths stay close (0.42 em against VT323's 0.40). |
| No `ResizeObserver` | `fitFeed`, `fitStrip` and `fitLegend` run on `resize`. |
| `getComputedTextLength` missing | The camera badge keeps its default 128-unit width. |
| No `hello` yet (the title) | The title uses `TITLE_MINDS`. |
| `S.unlock` missing | The legend and How to play use `{ blind: 2, badBulbs: 3, puppet: 3 }`. |
| A short left column | The legend shrinks first and is hidden whole when cut. |
| A picture too short for the subtitle | The subtitle strip from 900 px wide; under the picture at 700 px or less. |
| Many board sizes | `boardBody` caches up to 48 bodies, then starts over. |
| Leaving the title or end screen | Their loops stop; the title frees its canvas. |

## Testing Strategy

`test/look.test.js` reads `web/index.html`, `web/app.js` and `web/style.css` (comments stripped) and runs the pure parts of `app.js` (`WIDE`, `POS`, `TITLE_MINDS`, `titleLayout`) with `new Function`. It needs no server and no browser.

| Test in `test/look.test.js` | Criteria |
|---|---|
| every id `app.js` looks up exists | 1.6, 11.1 |
| no font size under 13 px | 1.2, 11.1 |
| the reduced-motion rule | 1.7, 11.1 |
| `.fine` and `footer.minds-foot` exist | 1.6, 11.1 |
| both maps use the 400×580 viewBox | 3.4 |
| `TITLE_MINDS` equals `MINDS` | 9.2 |
| nothing on the title waits more than 0.8 s; Play never hidden | 9.1 |
| the title scene's 30 fps and stop | 9.2 |
| night, IT and end sizes; the end board uses `boardArt` | 10.1, 10.2, 10.3 |
| no "door" a player can read; "YOUR CAMERA" | 8.1, 4.4 |
| the machines fill the viewBox | 3.4 |
| the 🎯 YOUR CAMERA badge at 13 px or more | 3.5 |
| the four help lines, the quiet line, the tricks | 8.2 |
| the four title cards | 9.4 |
| the short hint and heading | 8.3 |
| the wide shot's lines; names above 78% and off other boards | 4.2 |
| ERASED under the struck name; the map at the top of its panel | 3.2, 3.6 |
| camera view boards 25% larger; words above 78% | 4.3 |
| font fallbacks | 1.8 |
| the title keeps only its words | 9.4 |
| the scrim and solid cards | 9.5 |
| `titleLayout` at 1440×900 and 1280×720 (24 runs) | 9.3, 9.6 |
| `titleLayout` at 390×844 | 9.7 |
| the subtitle strip | 6.3 |
| the verdict buttons | 5.6 |
| the legend | 7.1, 7.2, 7.3, 7.4, 7.5 |
| the footer | 6.5 |

`test/page.test.js` (spec daemon-page) checks the page still loads its files and opens its WebSocket as before (1.6).

Not checked by a test: 1.1 (by reading the diff); 1.3, 1.4, 3.1 and the layouts above (worked out from the CSS, not measured); 1.5; most of Requirement 2 (the drawing itself); 3.3 and 3.7; 4.1; 5.1 to 5.5; 6.1, 6.2 and 6.4; 9.8; 10.1's lamp timing; 10.3's board states. A person reviewed screenshots at 1440×900, 1280×720 and 390×844 between runs, as the look-c and look-d prompts describe; those screenshots are not committed with this spec.
