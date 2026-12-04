# Tasks
- [x] 1. `deploy/pages/local.js`: the browser game host and its transport (R5, R6, R8, R9, R10, R13), with the offline fallback lines only
- [x] 2. `web/app.js`: `connect()` picks `window.DaemonLocal` when it exists (R7); `mindBadge` shows "written by Kiro" for `kiro-bank` (R14)
- [x] 3. `deploy/pages/boot.js`, `deploy/pages/_headers`, `tools/pages-build.mjs`, the `pages:build` script, `dist/` in `.gitignore` (R1 to R4, R15)
- [x] 4. `test/pages.test.js` and `test/local-game.test.js` (R19, R20); run `node --test test/*.test.js` and `npm run pages:build` once
- [x] 5. `tools/make-lines.mjs` with `--check` and `--only` (R16 to R18); do not run the real Kiro calls in this task, only `--check` on a small hand-made sample in the test
- [x] 6. `deploy/pages/local.js` reads `lines.json` and phrases lines from the bank (R11, R12, R14); tests for the fact sentence and the no-repeat pick
