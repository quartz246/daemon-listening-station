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
8. THE browser host SHALL send `hello` with `voices: false` unless the voice clips loaded (requirement 23), and the page SHALL request no voice audio when a message has no voice id.
9. THE browser host SHALL keep the game in `sessionStorage` after every message it handles, and SHALL answer `resume` from it, so a reload returns to the same morning.
10. IT's plan in the browser SHALL be the engine's best-ranked legal option (`planOptions()[0]`, with the same de-duplication as `killerPlan`), an hour drawn from `HOURS`, and a taunt from the line bank. IT's forged recording SHALL be the same default the server uses when the model gives no answer. Every plan SHALL pass `validPlan`, else the engine's `fallbackPlan()` is used.

## The lines
11. THE browser host SHALL phrase each line from `lines.json`, a bank written ahead of time by the game's own Kiro agents (`daemon-it` for taunts and IT's final words, `daemon-board` for every mind): taunts, last words for each (victim, cleared) pair, IT's final words for won and lost, and for each mind a few lead-ins for "awake", "asleep" and "static".
12. THE facts in a spoken line SHALL come from the engine only. For an awake witness the host SHALL append the engine's fact sentence (the same wording as the offline fallback in `server/mystery-ai.js`) after the mind's lead-in. A lead-in SHALL NOT contain a mind's name, a colour word, an hour or the words ON, OFF or BLINKING (the bank maker checks this and drops lines that do).
13. IF `lines.json` is missing or a line is missing, THEN THE SYSTEM SHALL use the offline fallback text of `server/mystery-ai.js`.
14. WHEN a line comes from the bank, THE answer SHALL carry `provider: "kiro-bank"`, and the page SHALL show no badge for it. (The live game's "Kiro" and "Claude fallback" badges stay.)
15. THE static page SHALL say, in the title's fine print and in the footer, that on this page the minds' lines were written ahead of time by Kiro agents and IT plays the engine's best plan, and that the repo runs the agents live. It SHALL NOT say the agents are live on this page.

## The bank maker
16. `tools/make-lines.mjs` SHALL build `deploy/pages/lines.json` by calling `kiro-cli chat --no-interactive --agent <daemon-it|daemon-board> --trust-tools=` (the same call as `server/mystery-ai.js`), one call per mind and one per batch of IT lines, asking for JSON, and SHALL log every call to `docs/evidence/lines-calls.jsonl` (agent, what was asked for, milliseconds, lines kept, lines dropped; no dates).
17. THE bank maker SHALL validate every line (rule 12; taunts at most 12 words and no mind's name; last words must contain the cleared mind's name and "not"), SHALL keep what passes, and SHALL retry a batch once when fewer than the wanted number pass.
18. `tools/make-lines.mjs --check` SHALL validate an existing `deploy/pages/lines.json` without calling Kiro, and exit 1 on any bad line.

## Tests
19. `test/pages.test.js` SHALL run the build into a temp folder and check requirements 1 to 4, and SHALL check that no file in the output opens a websocket outside the `window.DaemonLocal` choice.
20. `test/local-game.test.js` SHALL load the browser host in Node with stand-ins for `window` and `sessionStorage`, play 200 whole games through its message interface with a scripted detective, and check: every game ends; every message type is one from requirement 6; every `answer` for an innocent witness matches `g.trueSight`; a `resume` after any message returns the same public state.

## Voices
The game played from the repo speaks every line with OpenAI text-to-speech (`server/tts.js`). The static page speaks with the same voices, from clips made ahead of time.
21. `tools/make-voices.mjs` SHALL render every clip the static game can speak to `deploy/pages/voices/<id>.mp3`, with the voices, acting directions and id function of `server/tts.js` (imported from it, so the live game and the clips cannot drift apart; `server/tts.js` SHALL behave as before), and SHALL write `deploy/pages/voices.json`: the sorted list of ids whose file exists, no dates.
   a. for each mind, in its voice: each awake lead-in of the bank; "I was AWAKE at H a.m. My camera saw:" for H 1 to 6; and for each machine its camera watches (`SEES`) one clip per thing it can show: light ON, light OFF, BLINKING on and off, already gone, and TWO colours at once with each other mind's colour. The clip texts are the host's fact sentence split into these parts, so the parts spoken in a row are the sentence on screen.
   b. for each mind: each asleep and static line with `{hour}` filled, for H 1 to 6.
   c. last words: for each victim (its voice, dying) and each cleared mind, every variant in the bank.
   d. IT's voice: every taunt and every final line.
   e. the narrator: "Night N." for N 1 to 6, and "<Name> was erased at H in the morning." for each mind and hour.
   Only lines the host would use are rendered (the same filters as the host).
22. THE voice maker SHALL print the clip count and total characters first; skip clips whose file exists; run 6 calls at a time; retry a failed call 3 times with a pause; stop with exit 1 and a clear message on 401 or 403; take the key from `OPENAI_API_KEY` only, never print it and never read a `.env` file; log each call to `docs/evidence/voices-calls.jsonl` (who, characters, milliseconds, bytes; no text, no key, no dates). `--dry-run` SHALL print the count and characters and call nothing; `--limit N` SHALL render only the first N missing clips.
23. WHEN `voices.json` loads, THE browser host SHALL send `hello` with `voices: true`, and SHALL give every message the server gives a voice id an ARRAY of clip ids in speaking order, leaving out ids not in `voices.json`: `answer.voice` (awake: lead-in, the "I was AWAKE" part, then the machine parts; asleep or static: the one line), `morning.narratorVoice` ("Night N." then the erased line), `morning.lastWordsVoice`, `morning.itVoice` (the taunt), `end.itVoice`. A line that fell back to the built-in text SHALL have no voice. WHEN `voices.json` does not load, no message SHALL carry a voice id.
24. `web/app.js` `playVoice` SHALL accept a string or an array of ids; an array is played clip by clip, back to back (about 60 ms between clips of one array, the existing pause after the last). THE clip URL SHALL be `voices/<id>.mp3` WHEN `window.DaemonLocal` exists, else `/tts/<id>`. A clip that fails to load SHALL be skipped without stopping the queue.
25. `tools/pages-build.mjs` SHALL copy `voices.json` and the `voices/` folder when they exist, SHALL still build without them, and SHALL fail IF `voices.json` lists a clip that is missing. On the static page, requests to `voices/` are static files, not game state (requirement 5).
26. `test/voices.test.js` SHALL check, with a stand-in synth and no network: the id function equals `server/tts.js` `register()`; the dry-run count is stable and matches requirement 21; every clip the host asks for in played games is in the list, and no part is left out; existing files are skipped and a 401 stops the run.

