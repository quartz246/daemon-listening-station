Build spec .kiro/specs/daemon-pages/ (read requirements.md, design.md, tasks.md first), tasks 1 to 6, in order, and tick each task when it is done.

Goal: a copy of DAEMON that runs with no server, as static files, so it can be hosted on Cloudflare Pages. The rules engine server/mystery.js runs in the browser unchanged. Read server/mystery-server.js (handle, night, end, persist, load) and server/mystery-ai.js (killerPlan, killerLie, speak, lastWordsLine, itFinal and their fallbacks) and port their logic into deploy/pages/local.js as the spec says.

Rules for this run:
- Do not change server/mystery.js. Do not change the rules of the game.
- In web/app.js change only connect() (the transport choice, exactly the one statement in the design) and mindBadge. Another task will restyle the page later; keep your edits to app.js that small. Do not edit web/index.html or web/style.css: the static wording of requirement 15 is applied by tools/pages-build.mjs to the copy in the out folder only.
- Do not start a server and do not call kiro-cli in this run. tools/make-lines.mjs is written and tested with --check only; a person runs the real calls afterwards. Until deploy/pages/lines.json exists the host uses the fallback lines (requirement 13), and the build must still succeed without it (print a one-line warning).
- New tests must pass in `node --test test/*.test.js`, and every existing test must still pass. Run `npm run pages:build` once and list what it wrote.
- End with a short report that labels each claim measured, inferred or not checked.
