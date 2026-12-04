# Implementation Plan: daemon-look

Each task names the Kiro run that built it (`docs/kiro-log/<UTC>-<run>/`); every run was Kiro CLI's `builder` agent working headless. Between runs a person reviewed screenshots and wrote the next run's prompt. One small edit was made by hand at the owner's order: hiding the selected camera's own dashed lines, so each sight line is drawn once (in task 3's code; KIRO.md, not checked).

- [x] 1. Set the palette, panels, buttons and type sizes in `web/style.css` (run look-a)
  - The `:root` variables, solid panels with a top highlight and a shadow, 6 px corners, buttons 40 px high or more, the filled main actions
  - No font size under 13 px; body text 15 px or more; lighter grain and vignette
  - _Requirements: 1.1, 1.2, 1.4, 1.5, 5.5_

- [x] 2. Write `boardArt` and draw the camera view with it in `web/app.js` (run look-a)
  - `boardBody` and `glowSprite` caches, the parts, the five light states, the red lens, the breathing, `caption`, `shelf`, `pool`
  - `drawBoard` uses `boardArt`; the canvas font floor `MON.minPx`
  - _Requirements: 1.3, 2.1, 2.2, 2.3, 2.4, 4.3_

- [x] 3. Redraw the map as boards on shelves (run look-a)
  - The SVG boards, labels in `ink(m)`, the erased state, "NOT IT" and "BLINDED"
  - Faint dashed sight lines; the two soft beams for the selected or hovered machine
  - _Requirements: 2.5, 3.1, 3.2, 3.3, 3.7_

- [x] 4. Show the wide shot when no machine is selected (run look-a)
  - `liveSpec(null)` returns `wide` once the game has started; `drawWide` and the `WIDE` table
  - _Requirements: 4.1_

- [x] 5. Lay out the room for 1440×900, 1280×720 and 390×844 (run look-a)
  - The three-column grid with no page scroll; one column under 900 px with the fixed verdict bar
  - _Requirements: 6.1, 6.2, 6.4_

- [x] 6. Restyle the camera wall, deck, videos left, helper line, death card, suspects board and verdict buttons (run look-a)
  - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_

- [x] 7. Add `test/look.test.js` with the first static checks and run `node --test test/*.test.js` (run look-a; 154 of 154)
  - _Requirements: 11.1_

- [x] 8. Make the title a living aisle with Play at once (run look-b)
  - `TITLE_MINDS`, `titleScene` at 30 frames a second while the title is shown, the 6 s event, the four cards, Play filled and sticky from the first frame
  - _Requirements: 9.1, 9.2, 9.3, 9.8_

- [x] 9. Draw the night screen with the large map and its lights going out (run look-b)
  - _Requirements: 10.1_

- [x] 10. Give IT's line its black, static layer (run look-b)
  - _Requirements: 10.2_

- [x] 11. Draw the end screen with IT's board and the hour-by-hour tables (run look-b)
  - _Requirements: 10.3_

- [x] 12. Add the Run B checks to `test/look.test.js`, run the suite, raise the `?v=` numbers (run look-b)
  - The run ended at 157 of 158; the one failure was in the concurrent voices run's work in progress (inferred in KIRO.md)
  - _Requirements: 11.2_

- [x] 13. Take the door out of everything the player reads (run look-c)
  - No door line or "DOOR" on either map, "YOUR CAMERA" on the monitor, no "door" in page text
  - The map's viewBox `0 0 400 580` with the machines filling it; the 🎯 YOUR CAMERA badge in place of the door beam
  - _Requirements: 3.4, 3.5, 4.4, 8.1_

- [x] 14. Cut How to play to four lines, and make the title cards say the same (run look-c)
  - _Requirements: 8.2, 9.4_

- [x] 15. Shorten the map hint and the Suspects heading (run look-c)
  - _Requirements: 8.3_

- [x] 16. Fix the wide shot from the screenshots (run look-c)
  - The two display lines at the top, the boards moved up and apart, names clear of each other and above 78%, "ERASED" under an erased name instead of a strike
  - _Requirements: 4.2_

- [x] 17. Fix the map from the screenshots (run look-c)
  - "ERASED" on its own label under the struck name; the map at the top of its panel with the hint under it
  - _Requirements: 3.2, 3.6_

- [x] 18. Draw the camera view's boards 25% larger, with their words above the subtitle (run look-c)
  - _Requirements: 4.3_

- [x] 19. Add the font fallback stacks and the sized `VT323 Fallback` face (run look-c)
  - _Requirements: 1.8_

- [x] 20. Add the Run C checks to `test/look.test.js`, run the suite, raise the `?v=` numbers (run look-c; 176 of 176)
  - _Requirements: 11.2_

- [x] 21. Put the title's words in a column with a scrim, cut two lines, make the cards solid (run look-d)
  - _Requirements: 9.4, 9.5_

- [x] 22. Frame the column with the aisle: `titleLayout`, the event outside the column, the narrow band (run look-d)
  - `drawRoom` takes the vanishing point's height and returns its cache key
  - _Requirements: 9.3, 9.6, 9.7_

- [x] 23. Add the subtitle strip under a short picture (run look-d)
  - _Requirements: 6.3_

- [x] 24. Keep each verdict button on one line (run look-d)
  - _Requirements: 5.6_

- [x] 25. Add the legend "What the lights mean" (run look-d)
  - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5_

- [x] 26. Keep the footer on one line with its text in a tooltip (run look-d)
  - _Requirements: 6.5_

- [x] 27. Add the Run D checks to `test/look.test.js`, run the suite, raise the `?v=` numbers (run look-d; 184 of 184)
  - _Requirements: 11.3_

- [x] 28. Rewrite this spec from the code as built (run specs-kiro)
  - Requirements in user stories and EARS with the old-to-new table, this design with the palette and layouts, and these tasks; no code changed
  - _Requirements: 11.1, 11.2, 11.3_
