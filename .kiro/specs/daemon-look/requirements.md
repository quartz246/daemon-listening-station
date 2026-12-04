# Daemon look — requirements (EARS)
The game plays well but looks unfinished: the page is almost black, the text is small and dim, the aisle map is a small wire diagram in an empty panel, and the monitor is dead static until a machine is tapped. This spec rebuilds how the game looks. It changes no rule, no message and no wording that explains a rule.

Measured on the old page at 1440×900: map boxes 68×40 px on screen, `.m-id` text about 8 px, hint text 13 px at about 3:1 contrast, the Play button invisible for the first 4 seconds.

## Everywhere
1. THE SYSTEM SHALL draw everything itself (canvas, SVG, CSS). No image, video or new font file is added, and no new network request.
2. THE SYSTEM SHALL show no text smaller than 13 px on screen at 1440×900 or at 390×844, and body text SHALL be at least 15 px.
3. THE SYSTEM SHALL keep every text at a contrast of at least 4.5:1 against what is behind it (7:1 for the helper line and the suspects board).
4. THE SYSTEM SHALL keep each mind's colour from `MINDS` and use it the same way everywhere: its light, its name, its row, its camera tile.
5. THE SYSTEM SHALL keep every element id that `web/app.js` uses, the `.fine` paragraph and the `footer.minds-foot` (the static build rewrites their text), and SHALL keep `test/page.test.js` passing.
6. WHERE the user prefers reduced motion, THE SYSTEM SHALL stop the shake, the flash and the glitch, and keep only slow fades.
7. THE SYSTEM SHALL fit one screen with no page scroll at 1440×900 and at 1280×720 in the room, and SHALL scroll in one column at 390×844 with the Sleep and "I know who IT is!" buttons fixed at the bottom.

## Title
8. WHEN the title is shown, THE SYSTEM SHALL show the Play button within 0.8 seconds, in the first screen, at 1440×900 and at 390×844.
9. THE title SHALL show a living picture of the aisle behind the logo: seven boards on shelves in perspective, each with its light in its colour, breathing; about every 6 seconds one light goes off, something dark passes it, and the light comes back.
10. THE title SHALL explain the game in four short cards (the four steps that are there today, same words), not in a slow fade of paragraphs.

## The room
11. THE aisle map SHALL fill its column: at 1440×900 each machine is at least 120×80 px on screen and its name at least 16 px.
12. Each machine on the map SHALL look like a board: a dark green circuit board with a chip, header pins, a camera lens and a wide light bar that glows in the mind's colour and breathes; an erased machine is dark and cracked with its name struck through.
13. WHEN a machine is selected or pointed at, THE map SHALL show what its camera sees as two soft beams from its lens to the two machines it watches, in that mind's colour; the other sight lines stay faint.
14. WHEN no machine is selected, THE monitor SHALL show a wide shot of the whole aisle with all seven machines and their lights as they are now (erased machines dark), with the line "TAP A MACHINE TO LOOK THROUGH ITS CAMERA", instead of plain static.
15. THE monitor picture of a camera's view SHALL show each machine as the same kind of board as the map, large, on a shelf, with its light glowing onto the shelf and the floor; light OFF, BLINKING, two colours and ERASED SHALL each be clear at a glance and still carry their words.
16. THE camera wall SHALL show each tile's name at 14 px or more in the mind's colour, mark the selected tile with a bright frame, and mark an erased mind's tile "ERASED".
17. THE suspects board SHALL give each mind a row at least 40 px high with a colour chip, the name at 18 px, a large "not IT" toggle (at least 40 px high, a clear on state), and evidence chips at 14 px or more.
18. THE helper line SHALL be the brightest text in the room, with one clear arrow or icon, at 18 px or more.
19. THE "videos left" counter SHALL show three tape icons at 22 px or more, used ones dimmed and struck.
20. THE Sleep button SHALL be a filled, bright button when no videos are left, and the "I know who IT is!" button SHALL be a filled red button whenever it can be pressed.

## Night, IT, the end
21. THE night screen SHALL show the same board drawings as the map, large, with their lights going out one by one, and the terminal lines at 18 px or more.
22. WHEN IT speaks, THE SYSTEM SHALL show its line at 34 px or more at 1440×900, centred, with a slow static distortion; "tap to go on" at 16 px or more.
23. THE end screen SHALL show who IT was with that mind's board drawing, large, and the hour-by-hour tables with cells at least 22 px and readable names.

## Proof
24. `test/look.test.js` SHALL check statically: every id that `app.js` looks up with `$('#…')` exists in `index.html`; `style.css` has no `font-size` below 13px (clamp minimums included); the `prefers-reduced-motion` rule exists; `.fine` and `footer.minds-foot` exist.

## Run C: after the screenshots, and the owner's orders (Dec 4)
Seen on the screenshots at 1440×900 and 390×844: on the wide shot the line "TAP A MACHINE…" sits on the names of the two front boards and the subtitle box covers them; an erased machine's struck name runs into its "ERASED" label on the map; the map floats in the middle of its panel with an empty band above it; the boards in a camera view are small; when the Google Fonts request fails the whole page falls back to Courier. The owner asked to remove the door from the design, to make How to play simpler, and to shorten wordy texts. Requirements 25 to 36 change how the page looks and what it says; they change no rule and no engine message.

### The door is gone (owner order A)
25. THE SYSTEM SHALL show the word "door" nowhere a player can read it: no dashed door line and no "DOOR" text on the room map or the night map, "YOUR CAMERA" (not "YOUR CAMERA (BY THE DOOR)") on the monitor, and no "door" in any other text of `web/`. Code names (`doorLine`, `d.door`, class names) and the engine's messages stay; the player still has their own camera.
26. THE map's viewBox SHALL be `0 0 400 580`, so the seven machines fill it with no empty band at the bottom (both maps).
27. WHILE the player's own camera is pointed at a living machine, THE room map SHALL mark that machine with a 🎯 badge on its corner that says "YOUR CAMERA" at 13 px or more on screen; there is no beam from the edge of the map to it.

### How to play, simpler (owner order B)
28. THE How to play box SHALL list exactly these four lines, at 18 px or more with generous spacing:
    1. 💡 **Light ON** when someone was erased = that mind was at home. **Not IT.**
    2. 🌙 **Light OFF** = asleep… or IT, out of its machine.
    3. 📼 Watch **3 videos** each morning. Tick the minds that are **not IT**.
    4. 🤥 **IT lies**, and learns a new trick each night. When you are sure, press **I know who IT is!**

    Under them one quiet line, "Only two minds left = IT wins.", then the "IT's tricks so far" block as before. The costume colour, last words and the player's own camera are taught by the helper line and the trick boxes when they happen, not in this box.
29. THE four cards on the title SHALL use the same four sentences and icons as requirement 28 (this replaces "same words" in requirement 10).

### Fewer words (owner order C)
30. THE hint under the aisle map SHALL read only "Tap a machine to look through its camera.", and the small text of the Suspects heading SHALL read "tick who is not IT".

### Fixes from the screenshots
31. WHEN the monitor shows the wide shot, THE on-screen display SHALL show "THE AISLE · LIVE" on its first line and "TAP A MACHINE TO LOOK THROUGH ITS CAMERA" on its second, at the top of the picture where a camera's name sits in a camera view; no board name SHALL fall in the bottom 22% of the picture, and no name SHALL cover another board. An erased machine's name SHALL not be struck through on the monitor: the name, and under it "ERASED" in red.
32. ON the map, an erased machine's struck name and its "ERASED" label SHALL be on separate lines.
33. THE map SHALL sit at the top of its panel, directly under the "The aisle" heading, with the hint right under the map.
34. IN a camera view, THE boards SHALL be about 25% larger than before (325×212 in the 960×600 picture), with their names and light words readable and ending above the subtitle area (above 78% of the picture's height at 1440×900).
35. EVERY font variable (`--serif`, `--sc`, `--type`, `--vt`) SHALL have a local fallback stack (serif: Georgia; screens: ui-monospace, 'Cascadia Mono', Menlo, Consolas) and no Courier, and the fallback for VT323 SHALL be sized to VT323's width so labels and buttons do not overflow when the Google Fonts request fails; the canvas text uses the same fallback.

### Proof
36. `test/look.test.js` SHALL check statically: no player-readable "door" in `index.html` and none of the removed door texts in `app.js`; the new viewBox on both maps; the "YOUR CAMERA" badge; the four help lines and the four title cards with the same sentences; the two short texts; the wide-shot display lines and that every board name of the wide shot ends above 78% of the picture at the largest canvas font; the font fallback stacks.
