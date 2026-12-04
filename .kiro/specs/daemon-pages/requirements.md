# Requirements Document: daemon-pages

First drafted on Dec 4 2026 by a person with another AI coding assistant; extended by Kiro during runs look-c, look-d and voices; rewritten in full by Kiro (run specs-kiro) from the code as built.

## Introduction

DAEMON normally runs as a Node server (`npm start`) that calls the game's Kiro agents live over a WebSocket. This spec covers a second way to play: a static copy of the game that needs no server, so it can be hosted as plain files (Cloudflare Pages, https://daemon-game.pages.dev/). The rules engine `server/mystery.js` runs in the browser unchanged. No model runs on the static page. The minds' lines come from a bank written ahead of time by the game's own Kiro agents, IT plays the engine's best-ranked plan, and the voices are clips made ahead of time with the live game's text-to-speech voices. The game played from the repo is not changed by this spec.

## Glossary

- **Live game**: the game served by `server/mystery-server.js`, with the Kiro agents `daemon-it` and `daemon-board` called for every AI decision.
- **Static page**: the site written by `npm run pages:build` into `dist/`.
- **Browser host**: `deploy/pages/local.js`. It plays the server's part inside the page.
- **Transport**: the object `app.js` sends to and receives from. In the live game it is a `WebSocket`; on the static page it is `window.DaemonLocal()`.
- **Line bank**: `deploy/pages/lines.json`, the lines written ahead of time by `daemon-board` (every mind) and `daemon-it` (IT).
- **Lead-in**: a short opening a mind says before the engine's fact sentence. It carries no fact.
- **Fact sentence**: the engine's words for what a camera saw, the same as the offline fallback in `server/mystery-ai.js` (for example "I was AWAKE at 3 a.m. My camera saw: Ruby's machine: Ruby's light ON; Moss's machine: light OFF").
- **Offline fallback**: the plain-facts text `server/mystery-ai.js` speaks when no model answers.
- **Clip**: one mp3 file `deploy/pages/voices/<id>.mp3`. Its id is the first 24 hex digits of sha256(`who|dying|text`), as in `server/tts.js`.
- **Voice list**: `deploy/pages/voices.json`, the sorted ids of the clips that exist.
- **Bank maker**: `tools/make-lines.mjs`. **Voice maker**: `tools/make-voices.mjs`. **Build**: `tools/pages-build.mjs`.

## Requirements

### Requirement 1: The static build

**User Story:** As the owner, I want one command that writes a complete static site, so that the game can be hosted with no server and nothing private leaks into it.

#### Acceptance Criteria

1. WHEN `npm run pages:build` runs, THE build SHALL write to `dist/` (git-ignored) the files of `web/` (no dotfiles), `server/mystery.js` as `mystery.js`, `local.js`, `boot.js` and `_headers` from `deploy/pages/`, and the line bank when it exists, and SHALL print every file it wrote with its size.
2. THE build SHALL copy `server/mystery.js` byte for byte, and IF the copy differs THEN THE build SHALL exit 1.
3. THE build SHALL change only the out folder's `index.html`: the `app.js` script tag becomes `<script type="module" src="boot.js"></script>`, and `web/index.html` stays as it is.
4. IF a local file that the out `index.html` loads, or `app.js` or `mystery.js`, is missing from the out folder, THEN THE build SHALL exit 1 and name the file.
5. THE build SHALL copy nothing from `data/`, `media/`, `docs/`, `.kiro/`, `.env*` or `node_modules/`, and IF a text file in the out folder contains a calendar date or a machine path THEN THE build SHALL exit 1.
6. IF the out folder is not empty and is not an earlier pages build, THEN THE build SHALL exit 1 without changing it.
7. IF the line bank is missing, THEN THE build SHALL print one warning and still succeed.
8. THE build SHALL write a `_headers` file that sets `cache-control: no-cache` for `/*`.

### Requirement 2: The game runs in the browser

**User Story:** As a player, I want to play the whole game from static files, so that I can try DAEMON with no server and no login.

#### Acceptance Criteria

1. WHEN the page is loaded from the static build, THE SYSTEM SHALL play whole games with no WebSocket and no request to `/tts/` or `/status`; the only files it fetches are `lines.json`, `voices.json` and clips under `voices/`.
2. THE browser host SHALL send the same messages as `server/mystery-server.js` (`hello`, `started`, `night`, `morning`, `state`, `answer`, `accused`, `end`, `error`, `resumed`, `resume-failed`, `pong`) and SHALL accept `start`, `ask`, `watch`, `accuse`, `sleep`, `resume`, `ping` and `clientlog` (which it ignores).
3. WHEN `window.DaemonLocal` exists, `web/app.js` SHALL use it as its transport; otherwise `web/app.js` SHALL open a WebSocket (`wss` on https, `ws` otherwise) at `/ws` on `location.host`. This choice SHALL be the only change to the page's game logic.
4. THE transport SHALL open, and send `hello`, on a later tick than its creation, SHALL deliver every message on a later tick in the order sent, and SHALL handle incoming messages one at a time.
5. IF handling a message fails, THEN THE browser host SHALL send `error` with the text "Something broke in the wire. Try again."
6. THE browser host SHALL save the game to `sessionStorage` under `daemon-local-<gid>` after every message it handles; WHEN `resume` names a saved game, THE browser host SHALL answer `resumed` with the same public state, the last morning and the answers so far; IF there is no saved game or it is over, THEN THE browser host SHALL answer `resume-failed`; WHEN a game ends, THE browser host SHALL remove its saved copy.
7. WHEN `sleep` arrives while the game is at dusk (the page was reloaded during a night), THE browser host SHALL run that night again.
8. THE browser host SHALL wait about 3.5 s between `night` and `morning` and about 1.2 s before an `answer`, so the night screen and the "loading video" moment are seen; the pacing SHALL scale with a `delay` option (0 in tests).

### Requirement 3: IT plays with no model

**User Story:** As a player of the static page, I want IT to play a fair, legal game without a model, so that the mystery still works.

#### Acceptance Criteria

1. WHEN a night starts, THE browser host SHALL take IT's plan from the engine's first-ranked option of `planOptions()` (de-duplicated by victim, static and puppet light, as `killerPlan` does on the server), with an hour drawn from `HOURS`.
2. IF there is no option or the plan fails `validPlan`, THEN THE browser host SHALL use the engine's `fallbackPlan()`.
3. WHEN IT is questioned, THE browser host SHALL forge IT's recording as the server does when the model gives no answer: the first "awake" lie that no camera exposes, else the first lie option.
4. THE browser host SHALL pick each night's taunt from the bank's taunts that name no mind, preferring ones not yet used in this game; IF the bank has none, THEN THE browser host SHALL use its six built-in taunts.

### Requirement 4: Lines from the bank, facts from the engine

**User Story:** As a player, I want the minds to sound like themselves while every fact stays true, so that the static page is fair and still has character.

#### Acceptance Criteria

1. WHEN an innocent mind or IT was awake, THE browser host SHALL speak a lead-in from that mind's bank, a space, and the fact sentence word for word.
2. WHEN a mind was asleep or its camera was filled with static, THE browser host SHALL speak one whole sentence from that mind's "asleep" or "static" bank lines that contains `{hour}`, with the hour filled in.
3. THE browser host SHALL take last words from the bank for the (victim, cleared mind) pair, using only lines that contain the cleared mind's name, and IT's final words from the bank's "won" or "lost" lines that name no mind.
4. THE browser host SHALL never pick the same variant twice in a row for the same mind and kind of line.
5. IF the line bank is missing or has no usable line for a case, THEN THE browser host SHALL speak the offline fallback text of `server/mystery-ai.js`, and the answer SHALL carry no `provider`.
6. WHEN an answer's line came from the bank, THE answer SHALL carry `provider: "kiro-bank"`, and THE page SHALL show no badge for it; THE page SHALL keep the live game's "Kiro" and "Claude fallback" badges.
7. THE browser host SHALL drop any lead-in that contains a mind's name, a colour word, a digit, the words two to six, "a.m.", "o'clock" or "midnight", ON or OFF, "off", "blink" or "flicker", or "light on".
8. WHEN IT is questioned, THE browser host SHALL use the lead-ins of the mind IT wears, as the server does.

### Requirement 5: The static page says what it is

**User Story:** As a Kiroween judge, I want the static page to say plainly how its minds speak, so that I am not misled about what runs live.

#### Acceptance Criteria

1. WHERE the line bank is present, THE build SHALL write in the title's fine print and in the footer that on this page the minds' lines were written ahead of time by Kiro agents, that IT plays the engine's best plan, and that the repo runs the agents live.
2. WHERE the line bank is missing, THE build SHALL write that the minds speak the engine's plain facts and IT plays the engine's best plan, and SHALL NOT say Kiro wrote the lines.
3. THE static page SHALL NOT say that the agents are live on this page.

### Requirement 6: The bank maker

**User Story:** As the owner, I want the game's own Kiro agents to write the bank, checked line by line, so that the static page speaks in Kiro's words and never states a fact.

#### Acceptance Criteria

1. WHEN `tools/make-lines.mjs` runs, THE bank maker SHALL call `kiro-cli chat --no-interactive --agent <daemon-board|daemon-it> --trust-tools=` (the same call as `server/mystery-ai.js`; `KIRO_BIN` and `KIRO_MODEL` as there): one `daemon-board` call per mind, and two `daemon-it` calls (taunts, final words), 4 at a time, each asking for JSON.
2. THE bank maker SHALL ask for 4 lead-ins, 3 asleep lines, 3 static lines and 2 last words for each other mind per mind; 30 taunts; and 8 "won" and 8 "lost" final lines.
3. THE bank maker SHALL keep only lines that pass its checks, without duplicates: no empty line, no stage directions or quotation marks, no gory word; lead-ins with no name, colour, hour or light word and at most 12 words; asleep and static lines with `{hour}` exactly once, no name, colour or other hour, and at most 25 words; taunts with no name and no number, at most 12 words; last words that contain the cleared mind's name, no other name, and "not", at most 12 words; IT's final lines with no name, at most 16 words.
4. IF fewer lines than wanted pass for a batch, THEN THE bank maker SHALL call once more for that batch and merge what passes.
5. THE bank maker SHALL log every call to `docs/evidence/lines-calls.jsonl` with the agent, what was asked for, milliseconds, whether a reply came, lines kept and lines dropped, and no date.
6. WHEN `--only <mind|it>` is given, THE bank maker SHALL rerun only that batch and merge it into the existing bank; IF the value names no mind and is not "it", THEN THE bank maker SHALL exit 1.
7. WHEN `--check` is given, THE bank maker SHALL validate the existing bank without calling Kiro, print each bad line as `bad: …` and the line count, and exit 1 on any bad line or unknown key.

### Requirement 7: The voice maker

**User Story:** As the owner, I want every line the static page can speak rendered once with the live game's voices, so that the static page is not silent and sounds like the live game.

#### Acceptance Criteria

1. THE voice maker SHALL use `voiceId` and `synth` exported from `server/tts.js`, so the live game and the clips share one voice table, one acting direction and one id function; `register()` and `audioFor()` in `server/tts.js` SHALL behave as before.
2. THE voice maker SHALL load the browser host as the build lays it out (a temporary copy of `local.js` beside `server/mystery.js`, removed afterwards), so its wording and filters are the host's.
3. THE voice maker SHALL plan, with no duplicates and in a stable order: for each mind in its voice, each usable lead-in, "I was AWAKE at H a.m. My camera saw:" for H 1 to 6, and for each machine its camera watches one clip per thing it can show (light ON, light OFF, BLINKING on and off, already gone, TWO colours with each other mind); each asleep and static line for H 1 to 6; last words in the victim's dying voice for each cleared mind; IT's taunts and final lines; and the narrator's "Night N." for N 1 to 6 and "<Name> was erased at H in the morning." for each mind and hour.
4. WHEN it starts, THE voice maker SHALL print the clip count, the characters, and how many are missing; WHEN `--dry-run` is given, THE voice maker SHALL stop there, calling nothing and writing nothing.
5. THE voice maker SHALL skip clips whose file exists, run 6 calls at a time, and retry a failed call 3 times with a growing pause; an empty reply SHALL count as a failure.
6. IF OpenAI answers 401 or 403, THEN THE voice maker SHALL stop sending, print a clear message and exit 1.
7. THE voice maker SHALL read the key only from `OPENAI_API_KEY`, SHALL never print it, and SHALL read no `.env` file; IF clips are missing and the key is not set, THEN THE voice maker SHALL exit 1.
8. THE voice maker SHALL log each call to `docs/evidence/voices-calls.jsonl` with who, characters, milliseconds, bytes and any error status, and no text, key or date.
9. WHEN `--limit N` is given, THE voice maker SHALL render only the first N missing clips; after every run (also with `--limit` and after a 401) THE voice maker SHALL write `voices.json` as the sorted ids whose file exists; IF any clip failed, THEN THE voice maker SHALL exit 1.
10. IF `deploy/pages/lines.json` is missing, THEN THE voice maker SHALL exit 1.

### Requirement 8: Voices on the static page

**User Story:** As a player of the static page, I want to hear the minds, IT and the narrator, so that the static page feels like the live game.

#### Acceptance Criteria

1. WHEN `voices.json` loads as a list and `crypto.subtle` exists, THE browser host SHALL send `hello` with `voices: true`; otherwise THE browser host SHALL send `voices: false` and no message SHALL carry a voice key.
2. THE browser host SHALL give voice keys as arrays of clip ids in speaking order, leaving out ids not in `voices.json` and leaving out a key whose array would be empty: `answer.voice` (awake: the lead-in, the "I was AWAKE" part, then each machine part; asleep or static: the one line), `morning.narratorVoice` ("Night N." then the erased line), `morning.lastWordsVoice`, `morning.itVoice` (the taunt) and `end.itVoice`.
3. IF a line fell back to built-in text, THEN THE browser host SHALL give it no voice.
4. `web/app.js` `playVoice` SHALL accept one id or an array of ids, and SHALL play an array clip by clip with about 60 ms between the clips of one array and the usual pause after the last (500 ms after IT, 350 ms otherwise).
5. WHEN `window.DaemonLocal` exists, THE page SHALL fetch a clip from `voices/<id>.mp3`; otherwise from `/tts/<id>`.
6. IF a clip fails to load or decode, THEN THE page SHALL skip it and go on with the queue.
7. IF a message has no voice id, THEN THE page SHALL request no audio for it.
8. WHERE `voices.json` exists, THE build SHALL copy it and exactly the clips it lists into the out folder; WHERE it does not, THE build SHALL still succeed; IF `voices.json` is not a list of 24-hex ids, or lists a clip that is missing, THEN THE build SHALL exit 1.

### Requirement 9: Automated proof

**User Story:** As a reviewer, I want the static build, the host, the bank maker and the voice maker covered by tests that need no network, so that I can trust what this spec says.

#### Acceptance Criteria

1. `test/pages.test.js` SHALL run the build into temporary folders and check Requirement 1, Requirement 5, criterion 8.8, and that no JavaScript file in the output opens a WebSocket outside the `window.DaemonLocal` choice or asks `/tts/` or `/status` outside it.
2. `test/local-game.test.js` SHALL load the browser host in Node with stand-ins for `window`, `sessionStorage` and `fetch`, play 200 whole games with a scripted detective, and check that every game ends with a result, every message type is one of criterion 2.2, every innocent answer matches the engine's `trueSight`, a resume after any message returns the same public state; and, in further games, the plans, recordings and lines of Requirements 3 and 4.
3. `test/voices.test.js` SHALL check with a stand-in synth and no network that the clip id equals `server/tts.js` `register()` in Node and in the browser host, that the plan has the count criterion 7.3 gives and the dry run is stable and writes nothing, that every clip the host asks for in 150 played games is planned and none is left out, and that the voice maker skips, retries, honours `--limit`, stops on 401 and logs no text or key.
4. `test/make-lines.test.js` SHALL check `--check` on hand-made good and bad banks, and run the bank maker against a stand-in `kiro-cli` to check the call arguments, the one retry, the call log and the `--only` merge.

## Old number → new number

The R-numbers in test names, code comments and `docs/kiro-log/*/prompt.md` refer to the flat list this document replaced.

| Old | New |
|---|---|
| R1 | 1.1 |
| R2 | 1.5 |
| R3 | 1.2 |
| R4 | 1.4 |
| R5 | 2.1 |
| R6 | 2.2 |
| R7 | 2.3 |
| R8 | 8.1, 8.7 |
| R9 | 2.6 |
| R10 | 3.1, 3.2, 3.3 |
| R11 | 4.1, 4.2, 4.3, 4.4 |
| R12 | 4.1, 4.7, 6.3 |
| R13 | 4.5, 1.7 |
| R14 | 4.6 |
| R15 | 5.1, 5.2, 5.3 |
| R16 | 6.1, 6.2, 6.5 |
| R17 | 6.3, 6.4 |
| R18 | 6.7 |
| R19 | 9.1 |
| R20 | 9.2 |
| R21 (a to e) | 7.1, 7.2, 7.3 |
| R22 | 7.4 to 7.9 |
| R23 | 8.1, 8.2, 8.3 |
| R24 | 8.4, 8.5, 8.6 |
| R25 | 8.8 |
| R26 | 9.3 |
| (none) | 1.6, 1.8, 2.4, 2.5, 2.7, 2.8, 3.4, 4.8, 6.6, 7.10, 9.4: built, but not in the old list; the design's Testing Strategy says which of them a test checks |
