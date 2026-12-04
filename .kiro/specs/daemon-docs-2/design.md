# daemon-docs-2 — design

## Sources read
- `docs/kiro-log/*/summary.md` and `prompt.md`: run times, files changed, test results. look-d (Run D of daemon-look) ran while this was written and ended at 09:06 (UTC−7) with 184 of 184; its work was not yet committed.
- `.kiro/specs/daemon-pages/` and `.kiro/specs/daemon-look/`: requirements counted as numbered EARS lines, tasks as `- [x]` / `- [ ]` lines, at the time of reading.
- `docs/evidence/lines-calls.jsonl`, `deploy/pages/lines.json`, `tools/make-lines.mjs`: the line bank.
- `docs/evidence/voices-calls.jsonl`, `deploy/pages/voices.json`, `tools/make-voices.mjs`, `server/tts.js`: the voice clips.
- `tools/pages-build.mjs`, `deploy/pages/local.js`: what the static build does and says.
- `git log`, `web/index.html` (fonts), `package.json` (dependencies).
- A GET of https://daemon-game.pages.dev/ to check that the demo answers and what its fine print says.
- `node --test test/*.test.js`, run last.

## Wording
- Plain words, short sentences, no slogans or superlatives.
- "another AI coding assistant" for the non-Kiro helper; `claude-fallback` and the `claude` binary are "a second assistant as a logged fallback".
- How to play uses the four lines of daemon-look requirement 26 onward (the help box), and "your own camera" with no door.
- The hand-made sight-line fix has no file of its own in the repo: it is stated as the owner's account, labelled not checked.

## Files
`README.md`, `KIRO.md`, `docs/SUBMISSION.md`, `docs/DEVPOST_PASTE_FINAL.md` (new). `docs/DEVPOST_PASTE.md` stays as it is.
