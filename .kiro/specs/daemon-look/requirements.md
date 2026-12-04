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
