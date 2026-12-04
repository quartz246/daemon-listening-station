# Requirements Document: daemon-look

First drafted on Dec 4 2026 by a person with another AI coding assistant; extended by Kiro during runs look-c, look-d and voices; rewritten in full by Kiro (run specs-kiro) from the code as built.

## Introduction

This spec is how DAEMON looks: the title, the security room, the night, IT's line and the end screen in `web/index.html`, `web/style.css` and `web/app.js`. The room is a security room at night, lit by its screens and by seven coloured lights. A child of 8 should be able to read the room by its lights. Dread comes from a light that should be on and is not, never from text that is too small or too dim to read.

This spec changes no rule, no engine message and no wording that explains a rule, except where it says so (the four-line How to play, the short hints, and no "door" in what a player reads). The transport and the provider badge in `web/app.js` belong to spec daemon-pages.

Before this spec, measured on the old page at 1440×900: the map's machines were 68×40 px on screen, their ids about 8 px high, the hint text 13 px at about 3:1 contrast, and the Play button was hidden for the first 4 seconds.

## Glossary

- **Board**: one machine (an Intel Galileo) drawn as a circuit board with a light bar and a camera lens.
- **Light bar**: the wide light across the top of a board, in its mind's colour. Its states are ON, OFF, BLINKING, TWO colours (IT in a costume) and gone (erased).
- **Map**: the aisle seen from above, an SVG (`#map` in the room, `#night-map` at night).
- **Monitor**: the large canvas `#feed`, 960×600, in the middle of the room.
- **Wide shot**: the monitor's view of the whole aisle when no machine is selected.
- **Camera view**: the monitor showing what one machine's camera sees, live or in a video.
- **Camera wall**: the eight small tiles under the monitor: the player's own camera and the seven machines.
- **Subtitle**: `#sub`, the spoken line shown on the monitor.
- **Helper line**: `#coach`, the line that always says the next step.
- **Column**: on the title, `.title-wrap`, the centred box that holds the words.
- **Scrim**: the soft dark gradient behind the column.
- **`ink(m)`**: a mind's colour moved 40% toward white, used for its name as text.

## Requirements

### Requirement 1: Readable and consistent everywhere

**User Story:** As a player of 8 or older, I want every word big and clear and every mind's colour to mean the same thing everywhere, so that I can play without squinting or guessing.

#### Acceptance Criteria

1. THE SYSTEM SHALL draw everything with canvas, SVG and CSS, and SHALL add no image, video or font file and no network request.
2. THE SYSTEM SHALL set no `font-size` in `style.css` below 13 px (the minimum of a `clamp()` included), and body text SHALL be 15 px or more.
3. WHILE the monitor picture is at least 336 px wide on screen, THE SYSTEM SHALL draw the monitor's words at 14 CSS px or more (a canvas font floor of up to 40 canvas px).
4. THE SYSTEM SHALL keep text at a contrast of at least 4.5:1 against its background, and 7:1 for the helper line and the suspects board.
5. THE SYSTEM SHALL take each mind's colour from the `hello` message (`MINDS` in `server/mystery.js`) and use it the same way everywhere: the light in `color(m)`, the name as text in `ink(m)`, on the map, the camera wall, the deck and the suspects board.
6. THE SYSTEM SHALL keep every element id that `web/app.js` looks up, the `<p class="fine">` paragraph and the `<footer class="minds-foot">` (the static build rewrites their text), and `test/page.test.js` SHALL keep passing.
7. WHERE the player prefers reduced motion, THE SYSTEM SHALL stop the shake, the red flash, the logo glitch, the moving grain, the motion of IT's static and the breathing of the lights, SHALL slow the map's glow, and SHALL keep only slow fades.
8. THE SYSTEM SHALL give every font variable (`--serif`, `--sc`, `--type`, `--vt`) a local fallback with no Courier (serif: Georgia; screens: `ui-monospace, 'Cascadia Mono', Menlo, Consolas`), and SHALL size the VT323 fallback (`'VT323 Fallback'`, local monospace faces at `size-adjust: 70%`) to VT323's width so labels and buttons do not overflow when Google Fonts does not load; canvas text SHALL use the same fallback.

### Requirement 2: One board drawing

**User Story:** As a player, I want each machine to look like a real little circuit board with a light, the same on every screen, so that I learn its look once and read it anywhere.

#### Acceptance Criteria

1. THE SYSTEM SHALL draw every board on a canvas (monitor, camera wall, title, end screen) with one function, `boardArt`: a dark green circuit board with a bevelled edge and faint traces, one big chip and two small ones, a row of header pins, a USB socket, a camera lens top right, and a light bar across the top.
2. THE SYSTEM SHALL draw the light states so each is clear at a glance: ON (the bar in the mind's colour with a glow on the board, the shelf and the floor), OFF (a dark bar and a dimmer board), BLINKING (an uneven stutter), TWO colours (the bar split in two), and gone (a grey-black board with a crack and no lens light).
3. WHILE a light is ON and reduced motion is not asked for, THE SYSTEM SHALL make it breathe slowly.
4. WHEN IT filled a camera with static, THE SYSTEM SHALL draw that board's lens ring red with a red glow.
5. THE map SHALL draw the same parts in SVG (board, chips, pins, lens, light bar with a soft glow), so its machines keep their click targets.

### Requirement 3: The aisle map

**User Story:** As a player, I want a big map of the aisle that shows who watches whom, so that I can choose whose camera to look through.

#### Acceptance Criteria

1. AT 1440×900, THE map SHALL show each machine at 120×80 px or more on screen, with its name at 16 px or more.
2. THE map SHALL draw each machine as a board on its shelf with its name on a dark label in `ink(m)`; WHEN a mind has been erased, THE map SHALL draw its board dark and cracked, strike its name, and put "ERASED" on its own label under the name.
3. WHEN a machine is selected or pointed at, THE map SHALL show two soft beams from its lens to the two machines it watches, in its colour, and hide that camera's own faint lines; every other sight line SHALL stay faint and dashed.
4. THE map's viewBox SHALL be `0 0 400 580` on both maps, with the seven machines filling it, closed walls, and no door line or "DOOR" text.
5. WHILE the player's own camera is pointed at a living machine, THE room map SHALL put a gold "🎯 YOUR CAMERA" badge on that board's top-left corner, at 13 px or more on screen.
6. THE map SHALL sit at the top of its panel, directly under the heading "The aisle", with the hint directly under the map.
7. WHEN the player has ticked a mind as not IT, THE map SHALL mark its board "NOT IT"; WHEN IT filled a camera with static last night, THE map SHALL mark that board "BLINDED" and draw its sight lines red.

### Requirement 4: The monitor

**User Story:** As a player, I want the monitor to show the aisle at once and each camera's view large, so that I always see the lights and what they mean.

#### Acceptance Criteria

1. WHEN the game has started and no machine is selected, THE monitor SHALL show the wide shot: all seven boards on shelves in perspective, Plum at the far end, each lit as it is now (erased boards gone), with its name in `ink(m)` under it.
2. WHILE the wide shot is shown, THE monitor SHALL write "THE AISLE · LIVE" on its first display line and "TAP A MACHINE TO LOOK THROUGH ITS CAMERA" on its second, fading slowly (steady under reduced motion); an erased board's name SHALL not be struck through but have "ERASED" in red under it; no name SHALL end below 78% of the picture's height or cover another board.
3. WHEN a camera view is shown, THE monitor SHALL draw each machine it watches as a 325×212 board (in the 960×600 picture) centred at 43% of the height, on a shelf, with its light on the shelf and the floor, and under it "G<n> · NAME" and the light word (LIGHT ON, LIGHT OFF, LIGHT BLINKING, TWO COLOURS: A + B, or ERASED); WHEN it is a video, THE monitor SHALL add what the light means; the words SHALL end above 78% of the picture's height.
4. WHEN the player's own camera is shown, THE monitor SHALL call it "YOUR CAMERA".

### Requirement 5: The room's controls

**User Story:** As a player, I want the buttons, tiles and suspects list to be large and plain, so that I can tell what to press next.

#### Acceptance Criteria

1. THE camera wall SHALL show each tile's name at 14 px or more in `ink(m)`, mark the selected tile with a bright frame, and mark an erased mind's tile "ERASED" and a blinded camera's tile "STATIC".
2. THE suspects board SHALL give each mind a row at least 40 px high with a colour dot, its name at 18 px, a "not IT" toggle at least 40 px high with a filled on state, and evidence chips at 14 px or more.
3. THE helper line SHALL be the brightest text in the room, start with one clear icon (such as 👉), and be 18 px or more.
4. THE "Videos left today" counter SHALL show three tape icons at 22 px or more, the used ones grey, dimmed and struck through.
5. WHEN no videos are left, THE Sleep button SHALL become a filled, bright gold button; WHILE "I know who IT is!" can be pressed, it SHALL be a filled red button.
6. FROM 1280 px wide up, THE two verdict buttons SHALL each keep their words on one line at 16 px or more, side by side when they fit and one above the other when not.

### Requirement 6: The room fits the screen

**User Story:** As a player on a laptop or a phone, I want the whole room laid out for my screen, so that I never hunt for a button or lose the picture under the words.

#### Acceptance Criteria

1. AT 1440×900 and 1280×720, THE room SHALL fit one screen with no page scroll, in three columns: the map, the monitor with its helper line, deck and camera wall, and the death card, suspects and verdict buttons.
2. WHEN the window is under 900 px wide, THE room SHALL be one scrolling column (helper line, monitor, deck, camera wall, map, death card, suspects), with the verdict buttons in a fixed bottom bar with a solid background and room for it under the page.
3. FROM 900 px wide, WHEN the monitor picture would be less than 420 px high on screen, THE subtitle SHALL be its own solid strip directly under the picture inside the monitor frame, two lines high, growing to three, then scrolling inside itself, and SHALL not cover the picture; the choice SHALL be measured on the frame, so the strip cannot switch itself off.
4. WHEN the window is 700 px wide or less, THE subtitle SHALL sit under the picture.
5. FROM 900 px wide, THE footer SHALL stay on one line at 13 px, cut with an ellipsis, with its full text in its tooltip; its text SHALL not change (the static build writes it).

### Requirement 7: What the lights mean

**User Story:** As a new player, I want a small key to the lights beside the map, so that I can check what a light means without opening the help.

#### Acceptance Criteria

1. WHERE the left column has room under the map panel, THE room SHALL show a panel "What the lights mean" with four rows, each a small drawn light bar and words at 15 px or more: "Light ON = at home", "Light OFF = asleep, or IT", "BLINKING = broken bulb, or IT's trick", "TWO colours = IT is there in a costume".
2. THE BLINKING row SHALL appear from the first night IT can make a light blink (the smaller of `unlock.badBulbs` and `unlock.puppet`).
3. THE bars SHALL be drawn in CSS: ON glows green, OFF is dark, BLINKING stutters (a slow fade under reduced motion), TWO is red and blue halves.
4. WHEN the column is short, THE panel SHALL shrink before the map, and IF it would be cut, THEN THE SYSTEM SHALL hide it whole.
5. WHEN the window is under 900 px wide, THE panel SHALL be hidden.

### Requirement 8: Plain words

**User Story:** As the owner, I want fewer and simpler words, and no door in what the player reads, so that a child can follow the game.

#### Acceptance Criteria

1. THE SYSTEM SHALL show the word "door" nowhere a player can read it (the page, the maps, the monitor, the helper line, the cards); code names such as `doorLine`, `d.door` and the class `door` and the engine's messages SHALL stay, and the player still has their own camera.
2. WHEN How to play opens, THE SYSTEM SHALL list exactly these four lines at 18 px or more, with space between them:
   1. 💡 **Light ON** when someone was erased = that mind was at home. **Not IT.**
   2. 🌙 **Light OFF** = asleep… or IT, out of its machine.
   3. 📼 Watch **3 videos** each morning. Tick the minds that are **not IT**.
   4. 🤥 **IT lies**, and learns a new trick each night. When you are sure, press **I know who IT is!**

   then the quiet line "Only two minds left = IT wins.", then "IT's tricks so far" with each trick learned (or a note that IT will learn tricks).
3. THE hint under the map SHALL read "Tap a machine to look through its camera.", and the small text of the Suspects heading SHALL read "tick who is not IT".

### Requirement 9: The title

**User Story:** As a Kiroween judge opening the game, I want a living picture of the aisle and a Play button at once, so that I see what the game is and can start in one click.

#### Acceptance Criteria

1. WHEN the title is shown, THE SYSTEM SHALL show the Play button within 0.8 s, filled, large and glowing, and SHALL keep it in view at the bottom of a short window.
2. THE title SHALL draw a living picture of the aisle behind the words: seven boards on shelves in perspective, each light in its colour and breathing, with its own copy of the seven names and colours (equal to `MINDS`, since there is no `hello` before the game); it SHALL draw at 30 frames a second at most and stop when the title is hidden.
3. ABOUT every 6 s, THE title SHALL take one board that stands wholly outside the column: its light stutters, goes out, a soft dark shape passes it, and the light comes back; under reduced motion the light does not stutter and the shape does not move.
4. THE title SHALL show only the kicker, the logo, "One of them is not itself any more. It is IT.", the red line "Every night IT sneaks out and erases one mind. Find IT before only two are left.", the four cards, Play and the fine print; the four cards SHALL use the same icons and sentences as How to play (criterion 8.2).
5. THE title's words SHALL sit in one centred column at most 820 px wide, with a scrim behind it that reaches 80% of `--ink` (`rgba(7,11,13,.8)`) and fades out at its edges, with no border or box shadow; the cards SHALL have a solid background.
6. WHERE there is 150 px or more of aisle on each side of the column (1440×900, 1280×720), THE scene SHALL frame the column: Ruby and Amber stand at the far left and right edges in the lower third; the other five stand one step back on shelves on each wall, each on the line from the vanishing point; the vanishing point is below the logo and above the column's bottom; no board crosses the logo; and every light bar shows at least 12 px outside the column and not behind a nearer board.
7. WHERE there is less than 150 px on a side (390×844), THE scene SHALL sit in a band at the top behind the logo, 30% to 45% of the height, dimmed and fading into the page, and the scrim SHALL be lighter at the top so the scene shows behind the logo.
8. THE four cards SHALL stand in a row, and two by two at 760 px wide or less.

### Requirement 10: Night, IT and the end

**User Story:** As a player, I want the night, IT's words and the end to be as strong as the room, so that the story lands.

#### Acceptance Criteria

1. WHEN a night starts, THE SYSTEM SHALL show the map large (the same drawing, not clickable) with its lights going out one by one every 0.4 s (once more than three are dark, one comes back), and IT's terminal lines at 18 px or more beside it, or under it at 760 px wide or less.
2. WHEN IT speaks, THE SYSTEM SHALL show its line centred on black with moving static, in VT323 at 34 px or more at 1440×900, with a red and mint split shadow and a slow static distortion, and "tap to go on" at 16 px or more; a tap, or 7 s, goes on.
3. WHEN the game ends, THE SYSTEM SHALL show the board of the mind IT wore, large, drawn with `boardArt`: gone and full of static under "IT IS STATIC NOW" when the detective found IT, lit in its colour (split with its last costume colour, when it wore one on the last night) under "IT IS STILL HERE" when IT got away; then the title, IT's last line, and for each night the plan and an hour-by-hour table with cells at least 22 px and readable names.

### Requirement 11: Automated proof

**User Story:** As a reviewer, I want the look checked by tests that need no browser, so that a later change cannot quietly break it.

#### Acceptance Criteria

1. `test/look.test.js` SHALL check statically that every id `app.js` looks up exists in `index.html`, that `style.css` has no font size under 13 px, that the reduced-motion rule names the shake, the flash and the glitch, and that `.fine` and `footer.minds-foot` exist.
2. `test/look.test.js` SHALL check the title constant against `MINDS`, Play's timing, the title scene's frame rate and stop, the night, IT and end sizes, the absence of "door", the viewBox, the camera badge, the four help lines and cards, the two short texts, the wide shot's lines and name positions at the largest canvas font, the erased label on the map, the map's place in its panel, the camera view's board size and word positions, and the font fallbacks.
3. `test/look.test.js` SHALL check the title's words, the scrim, `titleLayout` run for 1440×900 and 1280×720 with 12 logo and column positions each and for 390×844, the subtitle strip's 420 px rule and three-line limit, the verdict buttons, the legend, and the footer.

## Old number → new number

The R-numbers in test names, code comments and `docs/kiro-log/*/prompt.md` refer to the flat list this document replaced.

| Old | New |
|---|---|
| R1 | 1.1 |
| R2 | 1.2, 1.3 |
| R3 | 1.4 |
| R4 | 1.5 |
| R5 | 1.6 |
| R6 | 1.7 |
| R7 | 6.1, 6.2 |
| R8 | 9.1 |
| R9 | 9.2, 9.3 |
| R10 | 9.4 (its "same words" was replaced by old R29) |
| R11 | 3.1 |
| R12 | 2.1, 2.2, 2.3, 3.2 |
| R13 | 3.3 |
| R14 | 4.1 |
| R15 | 2.2, 4.3 |
| R16 | 5.1 |
| R17 | 5.2 |
| R18 | 5.3 |
| R19 | 5.4 |
| R20 | 5.5 |
| R21 | 10.1 |
| R22 | 10.2 |
| R23 | 10.3 |
| R24 | 11.1 |
| R25 | 8.1, 3.4, 4.4 |
| R26 | 3.4 |
| R27 | 3.5 |
| R28 | 8.2 |
| R29 | 9.4 |
| R30 | 8.3 |
| R31 | 4.2 |
| R32 | 3.2 |
| R33 | 3.6 |
| R34 | 4.3 |
| R35 | 1.8 |
| R36 | 11.2 |
| R37 | 9.5 |
| R38 | 9.6, 9.7, 9.5 (solid cards) |
| R39 | 9.4 |
| R40 | 9.3 |
| R41 | 6.3, 6.4. Dropped: the old claim that the picture is 420 px high or more at 1440×900. By the CSS widths the picture there is about 400 px high, so the strip is on at 1440×900 too (inferred, not checked in a browser). |
| R42 | 5.6 |
| R43 | 7.1 to 7.5 |
| R44 | 6.5 |
| R45 | 11.3 |
| (none) | 2.4, 2.5, 3.7, 9.8: built, but not in the old list |
