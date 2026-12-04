# daemon-docs — requirements (EARS)
Scope: the repo's Kiro story and README. Documents only; no code, test or rule changes.

- R1. THE REPO SHALL have a spec `.kiro/specs/daemon-game/` (requirements.md, design.md, tasks.md) that states the existing game as EARS requirements: nights, hours, who sees whom, masks, naps, the 3 questions, last words, the suspects board and the reveal.
- R2. THE daemon-game requirements SHALL each name the test in `test/mystery.test.js` or the code line that proves it, and SHALL say so plainly WHEN no test covers a requirement.
- R3. THE daemon-game tasks SHALL be ticked, with commit 126139f, for every part that already exists in that commit.
- R4. THE REPO SHALL have `.kiro/steering/product.md` that says what DAEMON is, who it is for, and its voice (Lovecraftian, never gory).
- R5. THE REPO SHALL have `.kiro/steering/tech.md` that names Node 22, ws, the files, the Kiro agents in `.kiro/agents/`, and `MYSTERY_AI=test` for offline play.
- R6. THE REPO SHALL have `README.md` with: what DAEMON is in 3 lines; how to play (`npm install && npm start`, http://localhost:8290/); the offline path (`MYSTERY_AI=test npm start`); how Kiro powers it (agents daemon-it and daemon-board, steering, specs, `tools/kiro-task.sh`, `docs/kiro-log/`); the history (split from github.com/quartz246/serenade-for-the-abandoned, commits 22d49f8 to ed508c9, Nov 23 to Dec 1 2026); tests; MIT license.
- R7. THE README history SHALL point to the earlier Kiro-over-ACP ghost in `archive/daemon-ghost-kiro/` by path only, and THE files under `archive/` SHALL NOT be moved or changed.
- R8. WHERE a README or steering line depends on work from another spec (daemon-server, daemon-kiro-agents, daemon-page), THE document SHALL name that spec, so a reader can check it landed.
- R9. THE change SHALL touch only `.kiro/specs/daemon-game/*`, `.kiro/specs/daemon-docs/*`, `.kiro/steering/product.md`, `.kiro/steering/tech.md` and `README.md`.
- R10. WHEN the documents are written, `node --test test/*.test.js` SHALL be run and its result reported.
