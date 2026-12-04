# daemon-docs — design
- Source of truth for the game spec: `server/mystery.js` and `test/mystery.test.js` as of commit 126139f. Line numbers in `.kiro/specs/daemon-game/` refer to those two files; `server/mystery.js` is frozen (its rules must not change), so its line numbers stay valid.
- Server and page are cited by function name, not line number: other sessions (specs daemon-server, daemon-page) are editing those files at the same time.
- The README describes the repo after the four Dec 3 specs land (daemon-server: standalone server on port 8290; daemon-kiro-agents: the daemon-it and daemon-board agents; daemon-page: the page served at /; daemon-docs: this one). Each line that depends on another spec names it (R8).
- The archive (`archive/daemon-ghost-kiro/`, `archive/README-daemon-ghost.md`) is linked from the README, never copied or moved (R7).
- Steering files use `inclusion: always` front matter, like `build-with-kiro.md`, so every Kiro agent in the repo reads them.
- Known gaps found while reading (reported, not fixed here, because the task forbids code and rule changes):
  - `server/mystery.js:20` cites `tools/fair_sim.mjs`, which is not in the repo; `tools/mystery_sim.py` simulates an older rule set (different eye layout, a meter).
  - The test name at `test/mystery.test.js:10` says "layout is not a ring", but the test does not assert it.
  - No test covers naps, the hidden killer in `publicState()`, or `reveal()`. These are open tasks in the daemon-game spec.
