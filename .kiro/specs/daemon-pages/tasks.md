# Tasks
- [x] 1. `deploy/pages/local.js`: the browser game host and its transport (R5, R6, R8, R9, R10, R13), with the offline fallback lines only
- [x] 2. `web/app.js`: `connect()` picks `window.DaemonLocal` when it exists (R7); `mindBadge` shows "written by Kiro" for `kiro-bank` (R14)
- [x] 3. `deploy/pages/boot.js`, `deploy/pages/_headers`, `tools/pages-build.mjs`, the `pages:build` script, `dist/` in `.gitignore` (R1 to R4, R15)
- [x] 4. `test/pages.test.js` and `test/local-game.test.js` (R19, R20); run `node --test test/*.test.js` and `npm run pages:build` once
- [x] 5. `tools/make-lines.mjs` with `--check` and `--only` (R16 to R18); do not run the real Kiro calls in this task, only `--check` on a small hand-made sample in the test
- [x] 6. `deploy/pages/local.js` reads `lines.json` and phrases lines from the bank (R11, R12, R14); tests for the fact sentence and the no-repeat pick
- [x] 7. Remove the "written by Kiro" badge: `mindBadge` in `web/app.js` shows nothing for `kiro-bank` (R14)
- [x] 8. `server/tts.js` exports `instructionsFor`, `voiceId`, `synth`, same behaviour; `tools/make-voices.mjs` with `--dry-run` and `--limit` (R21, R22); do not call OpenAI
- [x] 9. `deploy/pages/local.js`: clip texts, `voices.json`, voice id arrays on answer, morning and end (R23)
- [x] 10. `web/app.js` `playVoice`/`nextVoice`: arrays, the `voices/` URL, skip failed clips (R24); in-place edits only
- [x] 11. `tools/pages-build.mjs` copies the voices (R25); `test/voices.test.js` (R26) and the test updates; run `node --test test/*.test.js` and `npm run pages:build` once

