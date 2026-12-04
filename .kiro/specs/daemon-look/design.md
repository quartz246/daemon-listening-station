# Daemon look — design

## Feeling
A security room at night, lit by its screens. Dark, but not black: deep blue-green surfaces you can see the edges of, warm bone-white text, and seven strong colours that are the only bright things in the room. The colours are the game: a child should read the room by its lights. Dread comes from a light that should be on and is not, never from being unable to read.

## Palette (CSS variables in `:root`)
- `--ink #070b0d` page, `--deep #0d1518`, `--panel #111c20` (solid, with a 1 px top highlight `rgba(255,255,255,.06)` and a soft outer shadow), `--line #2a3f43`.
- `--bone #efe8d6` text, `--dim #a3b3ad` secondary text (this is the dimmest text allowed), `--rot #6ff0c8` accent, `--blood #ff4d63` danger, `--gold #e6c27a` helper and replay.
- Panels have 6 px corners. Buttons have 6 px corners, at least 40 px high, and a filled style for the main action.
- Keep the fonts already loaded (IM Fell English for story, VT323 for screens and labels, Special Elite for hints). Use VT323 at 16 px or more wherever it is used: it is small for its size.
- The grain and vignette stay, lighter: grain opacity .035, vignette to `rgba(0,0,0,.55)`.

## One board drawing, used everywhere
Write one function in `web/app.js`, `boardArt(c, x, y, w, h, opts)`, that draws a board on a 2D canvas: PCB body (dark green, bevelled edge, faint traces), one big chip and two small ones, a row of header pins, a camera lens top right (a ring with a glint; red when blinded), a light bar across the top that glows (`shadowBlur`, additive halo onto what is below), and the states: `off` (bar dark, board dimmer), `blink` (uneven stutter from the time `t`), `two` (bar split in two colours), `gone` (grey-black board, a crack, no lens light). `opts = { color, color2, state, t, label, sub, sel }`.
- The monitor (`drawBoard`), the wide shot, the title scene and the end screen call `boardArt`.
- The map stays SVG so it keeps its click targets and CSS states, but draws the same parts with SVG shapes (body, chip, pins, lens, bar with a blurred glow rect under it). Its viewBox becomes `0 0 400 640` with machines 150×96 at the same relative places; the svg is `width:100%; height:auto; max-height:100%`.
- Sight beams on the map: for the selected machine, a filled, blurred triangle from the lens to each watched machine (`opacity .22` in the watcher's colour) plus a thin bright line; all other sight lines `stroke #3a5a55`, 1 px, dashed.

## The room layout (1440×900)
`grid-template-columns: minmax(300px, 24vw) minmax(0, 1fr) minmax(340px, 26vw)`.
- Left: the map panel, full height.
- Middle: helper line, monitor (keeps its 16:10 picture), the deck (who + tape buttons + videos left), the camera wall.
- Right: the death card, the suspects board (scrolls inside itself if long), the two verdict buttons.
- Under 900 px wide: one column in this order: bar, helper, monitor, deck, wall (4 per row), map, death card, suspects; the verdict buttons become a fixed bottom bar with a solid background, and the page gets bottom padding for it.

## The wide shot (monitor standby)
`drawFeed` gets a mode `wide`: the room perspective that `drawRoom` draws, then the seven boards on two shelf rows receding to the vanishing point (three left, three right, Plum at the far end), each drawn with `boardArt` at a size that fits, lit as `liveSpec` knows them (alive: on, erased: gone), names under them. The line "TAP A MACHINE TO LOOK THROUGH ITS CAMERA" sits low, blinking slowly. `liveSpec(null)` returns `{ mode: 'wide' }` once the game has started.

## Title
Behind the logo, a full-screen canvas (the existing `#title-static` may be reused and renamed only if every use is updated) draws the same wide shot, dimmer, with the event of requirement 9 driven by time. The logo keeps its glitch. Under it: one line of story, the four step cards in a row (2×2 under 700 px), the warning line, the Play button (filled, large, glowing), the fine print. Nothing waits more than 0.8 s to appear.

## Night, IT, end
- Night: the big map (same SVG drawing, not interactive) centred; every 0.4 s one random lamp drops to dark and another returns; terminal lines beside it (under it on a phone).
- IT's layer: black with moving static (the existing noise tiles on a canvas or the grain at high opacity), the line in VT323 at `clamp(34px, 5vw, 64px)` with the red/mint split shadow that exists today.
- End: a header row with a `boardArt` canvas of the mind IT wore (two colours when IT won, `gone` when the detective won), the title, IT's last line; then the nights.

## What must not change
Rules, messages, the coach texts, the trick texts, the help list, ids. `connect()` and `mindBadge` belong to spec daemon-pages. Audio stays as it is.
