# Daemon pages — requirements (EARS)
A copy of the game that runs with no server, so it can be hosted as static files (Cloudflare Pages). The rules engine runs in the browser. The game played from the repo (`npm start`) stays as it is: live Kiro agents over the websocket.

## The build
1. WHEN `npm run pages:build` runs, THE SYSTEM SHALL write a complete static site to `dist/` (git-ignored): the files of `web/`, the unchanged rules engine `server/mystery.js`, the browser game host, the line bank, and a `_headers` file.
2. THE SYSTEM SHALL NOT copy anything from `data/`, `media/`, `docs/`, `.kiro/`, `.env*` or `node_modules/` into `dist/`, and SHALL NOT write a calendar date or a machine path into `dist/`.
3. THE build SHALL copy `server/mystery.js` byte for byte. The engine is frozen; the build SHALL NOT edit the rules.
4. THE build SHALL fail (exit 1) IF a file that `dist/index.html` loads is missing from `dist/`.

## The game in the browser
5. WHEN the page is loaded from `dist/`, THE SYSTEM SHALL play the whole game with no network request for game state: no websocket, no `/tts/`, no `/status`.
6. THE browser game host SHALL speak the same messages as `server/mystery-server.js` (`hello`, `started`, `night`, `morning`, `state`, `answer`, `accused`, `end`, `error`, `resumed`, `resume-failed`; and `start`, `ask`, `watch`, `accuse`, `sleep`, `resume`, `ping`, `clientlog` from the page), so `web/app.js` needs no second code path beyond choosing its transport.
7. WHEN `window.DaemonLocal` exists, `web/app.js` SHALL use it as its transport; otherwise it SHALL open the websocket at `/ws` on `location.host` as before. This is the only change to the page's game logic.
8. THE browser host SHALL send `hello` with `voices: false`, and the page SHALL request no voice audio when a message has no voice id.
9. THE browser host SHALL keep the game in `sessionStorage` after every message it handles, and SHALL answer `resume` from it, so a reload returns to the same morning.
10. IT's plan in the browser SHALL be the engine's best-ranked legal option (`planOptions()[0]`, with the same de-duplication as `killerPlan`), an hour drawn from `HOURS`, and a taunt from the line bank. IT's forged recording SHALL be the same default the server uses when the model gives no answer. Every plan SHALL pass `validPlan`, else the engine's `fallbackPlan()` is used.

## The lines
11. THE browser host SHALL phrase each line from `lines.json`, a bank written ahead of time by the game's own Kiro agents (`daemon-it` for taunts and IT's final words, `daemon-board` for every mind): taunts, last words for each (victim, cleared) pair, IT's final words for won and lost, and for each mind a few lead-ins for "awake", "asleep" and "static".
12. THE facts in a spoken line SHALL come from the engine only. For an awake witness the host SHALL append the engine's fact sentence (the same wording as the offline fallback in `server/mystery-ai.js`) after the mind's lead-in. A lead-in SHALL NOT contain a mind's name, a colour word, an hour or the words ON, OFF or BLINKING (the bank maker checks this and drops lines that do).
13. IF `lines.json` is missing or a line is missing, THEN THE SYSTEM SHALL use the offline fallback text of `server/mystery-ai.js`.
14. WHEN a line comes from the bank, THE answer SHALL carry `provider: "kiro-bank"` and the page SHALL show the quiet badge "written by Kiro".
15. THE static page SHALL say, in the title's fine print and in the footer, that on this page the minds' lines were written ahead of time by Kiro agents and IT plays the engine's best plan, and that the repo runs the agents live. It SHALL NOT say the agents are live on this page.

## The bank maker
16. `tools/make-lines.mjs` SHALL build `deploy/pages/lines.json` by calling `kiro-cli chat --no-interactive --agent <daemon-it|daemon-board> --trust-tools=` (the same call as `server/mystery-ai.js`), one call per mind and one per batch of IT lines, asking for JSON, and SHALL log every call to `docs/evidence/lines-calls.jsonl` (agent, what was asked for, milliseconds, lines kept, lines dropped; no dates).
17. THE bank maker SHALL validate every line (rule 12; taunts at most 12 words and no mind's name; last words must contain the cleared mind's name and "not"), SHALL keep what passes, and SHALL retry a batch once when fewer than the wanted number pass.
18. `tools/make-lines.mjs --check` SHALL validate an existing `deploy/pages/lines.json` without calling Kiro, and exit 1 on any bad line.

## Tests
19. `test/pages.test.js` SHALL run the build into a temp folder and check requirements 1 to 4, and SHALL check that no file in the output opens a websocket outside the `window.DaemonLocal` choice.
20. `test/local-game.test.js` SHALL load the browser host in Node with stand-ins for `window` and `sessionStorage`, play 200 whole games through its message interface with a scripted detective, and check: every game ends; every message type is one from requirement 6; every `answer` for an innocent witness matches `g.trueSight`; a `resume` after any message returns the same public state.
