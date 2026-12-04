Build spec .kiro/specs/daemon-look/ (read requirements.md, design.md and tasks.md first), Run B: tasks 8 to 12. Tick each task when it is done. Run A (the room) is done: read what it built in web/app.js (boardArt, the wide shot in drawFeed, the SVG boards in drawMap, ink()) and web/style.css, and reuse it. Do not redo or restyle the room.

Why: the owner says the game must look far better than it does. The title is the first thing a judge sees: today it is a black page with a logo, and the Play button is invisible for 4 seconds. Make the title a living picture of the aisle with the seven coloured lights, with a big Play button at once. Then the night screen, IT's line and the end screen, to the same standard as the room.

Rules for this run:
- Files: web/style.css, web/app.js, web/index.html, test/look.test.js, and the tasks.md ticks. Nothing else.
- Before the game starts the page has no `hello` message yet, so the title scene must not depend on S.minds: use the seven colours and names from a small constant for the title only, the same values as MINDS in server/mystery.js (read them there; do not import the file).
- Keep `.fine` and `footer.minds-foot`, their text, and every id. The static build (tools/pages-build.mjs) rewrites the text of those two elements by exact match, and test/pages.test.js checks it: run that test.
- The title canvas runs only while the title is shown, at no more than 30 frames a second, and stops when the game starts.
- Edit web/app.js only with in-place replacements of the functions you change. Never touch connect() or mindBadge. Change no rule, no message, and no wording of the helper lines, tricks or help list. The four title steps keep their words.
- Do not start a server or a browser. Check by reading and by `node --test test/*.test.js`. A person takes screenshots after this run and sends you the fixes.
- End with a short report that labels each claim measured, inferred or not checked.
