Fixes after the screenshots of spec .kiro/specs/daemon-look/, plus three orders from the owner. First add them to the spec (requirements 25 onward, a "Run C" block in tasks.md), then build them and tick them.

Owner orders (his words):
A. "remove door from the design". Remove the door from everything the player sees:
   - drawMap: no dashed gold door line, no "DOOR" text, on the room map and the night map. Use the freed space: the seven machines fill the map's viewBox (shrink the viewBox height or move the rows so there is no empty band at the bottom).
   - The beam from the door to the machine the player's own camera films goes away. Instead that machine gets a clear 🎯 mark on the map (a small target badge on its corner, with the words "YOUR CAMERA" at 13 px or more).
   - Monitor words: "YOUR CAMERA (BY THE DOOR)" becomes "YOUR CAMERA".
   - Search web/ for "door" in text a player can read and remove it. Code names (doorLine, d.door, class names) and the engine's messages stay: this is the look only, not the rule. The player still has their own camera.
B. "how it plays too much puke make simpler". The How to play box has ten lines. Replace the list in the help box with exactly these four, at 18 px or more, with generous spacing:
   1. 💡 <b>Light ON</b> when someone was erased = that mind was at home. <b>Not IT.</b>
   2. 🌙 <b>Light OFF</b> = asleep… or IT, out of its machine.
   3. 📼 Watch <b>3 videos</b> each morning. Tick the minds that are <b>not IT</b>.
   4. 🤥 <b>IT lies</b>, and learns a new trick each night. When you are sure, press <b>I know who IT is!</b>
   Under them one quiet line: "Only two minds left = IT wins." Then the "IT's tricks so far" block as today. Everything else the old list said (costume colour, last words, your own camera) the helper line and the trick boxes already teach when it happens; do not show it in the help box.
   The four cards on the title screen use the same four sentences (same words, same icons).
C. The owner finds the page wordy. Shorten these fixed texts, keeping the meaning: the map hint under the aisle ("Tap a machine to look through its camera." only), and the suspects heading's small text ("tick who is not IT").

Fixes from the screenshots (1440×900 and 390×844):
1. Wide shot on the monitor: the line "TAP A MACHINE TO LOOK THROUGH ITS CAMERA" is drawn over the names of the two front boards, and the subtitle box covers both. Move the line to the top of the picture as the on-screen display (where "RUBY'S CAMERA" is in a camera view): first line "THE AISLE · LIVE", second line "TAP A MACHINE TO LOOK THROUGH ITS CAMERA". Move the whole scene up so the lowest board names end above the subtitle area (the bottom 22% of the picture must stay free of board names), and keep names clear of other boards. An erased machine's name is not struck through on the monitor; it shows the name and under it "ERASED" in red.
2. Map: an erased machine's struck-through name overlaps its "ERASED" label. Give them separate lines.
3. Map panel: the map is centred vertically with an empty band above it. Align it to the top, directly under the "The aisle" heading, and put the hint right under the map.
4. Camera view (two machines): the boards are small in the picture. Make them about 25% larger, keeping names and the light words readable and clear of the subtitle.
5. Fonts: the page loads four fonts from Google Fonts; when that request fails the whole page falls back to Courier. Give every font variable a good local fallback stack so the page still looks right without them (serif: Georgia; screens: ui-monospace, 'Cascadia Mono', Menlo, Consolas; and letter-spacing tuned so the fallback does not overflow the buttons).

Rules for this run:
- Files: web/app.js, web/style.css, web/index.html, test/look.test.js, the spec files. Another Kiro run (voices) is editing playVoice, nextVoice and mindBadge in web/app.js and files under deploy/, tools/, server/tts.js and test/ right now. Edit app.js only with in-place replacements of what you change, re-reading the file just before each edit; never write the whole file back; never touch playVoice, nextVoice, mindBadge or connect(); never revert a change you did not make. If a test of the other run fails, leave it.
- Change no rule and no message of the engine. The helper lines (renderCoach, tapeTip) and trick texts stay, except any player-facing "door" word.
- Do not start a server or a browser. Run `node --test test/*.test.js`. Raise the ?v= numbers in index.html.
- End with a short report that labels each claim measured, inferred or not checked.
