# Implementation Plan: daemon-pages

Each task names the Kiro run that built it (`docs/kiro-log/<UTC>-<run>/`). Runs pages-1 and voices were Kiro CLI's `builder` agent working headless. Tasks 7 and 13 were run by a person with the tools Kiro wrote; Kiro's agents wrote the lines in task 7.

- [x] 1. Build the browser host and its transport in `deploy/pages/local.js` (run pages-1)
  - `createLocal({ storage, lines, voices, delay, rng })` and the WebSocket-shaped socket: later-tick open, `hello`, ordered delivery, one message at a time, `pong`, `clientlog` dropped
  - Port `handle`, `night` and `end` of `server/mystery-server.js`: `start`, `ask`, `watch`, `accuse`, `sleep` (with the dusk rerun), `resume`, and the pacing with `delay`
  - IT with no model: `killerPlan` from `planOptions()[0]` with `validPlan` and `fallbackPlan()`, `killerLie` as the server's no-answer default, the six built-in taunts
  - Save to `sessionStorage` after each message; `load` as the server's `load`; remove a finished game
  - The offline fallback lines of `server/mystery-ai.js`, word for word (`factsLine`, last words, IT's final words)
  - _Requirements: 2.1, 2.2, 2.4, 2.5, 2.6, 2.7, 2.8, 3.1, 3.2, 3.3, 3.4, 4.5_

- [x] 2. Let `web/app.js` choose its transport (run pages-1)
  - `connect()` uses `window.DaemonLocal()` when it exists, in the one statement the design gives
  - _Requirements: 2.3_

- [x] 3. Write the static build (run pages-1)
  - `deploy/pages/boot.js` (import the host, then append `app.js`) and `deploy/pages/_headers`
  - `tools/pages-build.mjs`: copy, compare the engine's bytes, rewrite the out `index.html` (script tag, fine print, footer), check loaded files, scan for dates and machine paths, refuse a folder that is not ours, warn with no bank
  - The `pages:build` script in `package.json`; `dist/` in `.gitignore`
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 5.1, 5.2, 5.3_

- [x] 4. Test the build and the host (run pages-1)
  - `test/pages.test.js`: builds into temporary folders, never `dist/`
  - `test/local-game.test.js`: the host in Node with stand-ins for `window`, `sessionStorage`, `fetch` and `WebSocket`; 200 seeded games with a scripted detective
  - Run `node --test test/*.test.js` and `npm run pages:build` once (149 of 149 passed at the end of the run)
  - _Requirements: 9.1, 9.2_

- [x] 5. Write the bank maker `tools/make-lines.mjs` (run pages-1)
  - The `kiro-cli chat --no-interactive --agent … --trust-tools=` call, 4 at a time, the prompts for `daemon-board` and `daemon-it`
  - `badLine` and `checkBank`; keep what passes; one retry for a short batch; the call log with no dates
  - `--only <mind|it>` with merge, `--check`, `--file`, `--log`
  - `test/make-lines.test.js` with a stand-in `kiro-cli`; the run made no real Kiro call
  - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 9.4_

- [x] 6. Phrase lines from the bank in `deploy/pages/local.js` (run pages-1)
  - Fetch `lines.json` in the browser; lead-in plus the fact sentence; whole asleep and static lines with `{hour}`; last words and IT's final words from the bank
  - `leadinOk` as a second guard; `pick` never repeats a variant twice in a row; `provider: "kiro-bank"`; IT uses the lead-ins of the mind it wears
  - Tests for the fact sentence, the bank lines and the no-repeat pick in `test/local-game.test.js`
  - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.7, 4.8_

- [x] 7. Write the line bank with the game's agents (a person ran `tools/make-lines.mjs` after pages-1)
  - 10 calls in `docs/evidence/lines-calls.jsonl`: 8 to `daemon-board` (one per mind and a retry for Amber), 2 to `daemon-it`
  - `deploy/pages/lines.json`, 220 lines; `--check` passes
  - _Requirements: 6.1, 6.5_

- [x] 8. Show no badge for bank lines (run voices)
  - `mindBadge` in `web/app.js` returns nothing for `kiro-bank`; the "Kiro" and "Claude fallback" badges stay
  - _Requirements: 4.6_

- [x] 9. Share the live game's voices and write the voice maker (run voices)
  - `server/tts.js` exports `VOICES`, `voiceId`, `instructionsFor` and `synth`; `register()` and `audioFor()` use them and behave as before
  - `tools/make-voices.mjs`: `loadHost`, `plan`, `run`, `writeList`; `--dry-run`, `--limit`; 6 at a time, 3 retries, stop on 401 or 403; key from `OPENAI_API_KEY` only; the call log with no text, key or date
  - The run made no OpenAI call
  - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9, 7.10_

- [x] 10. Give messages their clip ids in `deploy/pages/local.js` (run voices)
  - Export the clip texts `awakeHead`, `machinePart`, `narratorNight`, `narratorErased`, and `voiceId` with `crypto.subtle`
  - Fetch `voices.json`; `hello.voices`; arrays on `answer.voice`, `morning.narratorVoice`, `morning.lastWordsVoice`, `morning.itVoice`, `end.itVoice`; no voice for a built-in line
  - _Requirements: 8.1, 8.2, 8.3_

- [x] 11. Play arrays of clips in `web/app.js` (run voices)
  - `playVoice` takes one id or an array, 60 ms between clips of one array; `nextVoice` picks `voices/<id>.mp3` or `/tts/<id>` and skips a clip that fails
  - _Requirements: 8.4, 8.5, 8.6, 8.7_

- [x] 12. Copy the voices in the build and test them (run voices)
  - `tools/pages-build.mjs --voices`: copy the list and only the listed clips, build without them, fail on a bad list or a missing clip
  - `test/voices.test.js`, and the updates to `test/pages.test.js` and `test/local-game.test.js`; 166 of 166 passed at the end of the run
  - _Requirements: 8.8, 9.1, 9.3_

- [x] 13. Render the clips (a person ran `tools/make-voices.mjs` after the voices run)
  - 690 calls in `docs/evidence/voices-calls.jsonl`, none failed; 690 clips in `deploy/pages/voices/`, all listed in `deploy/pages/voices.json`
  - _Requirements: 7.3, 7.8, 7.9_

- [x] 14. Rewrite this spec from the code as built (run specs-kiro)
  - Requirements in user stories and EARS with the old-to-new table, this design, and these tasks; no code changed
  - _Requirements: 9.1, 9.2, 9.3, 9.4_
