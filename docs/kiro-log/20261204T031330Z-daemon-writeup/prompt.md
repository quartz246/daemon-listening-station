Write the submission texts for DAEMON from evidence in this repo only (every number must come from a file or a command you run; label measured / inferred).
1. KIRO.md, at most 1,200 words: how Kiro was used, in the rules' order:
   - IDE/CLI/Web/Crew: Kiro CLI only, plus Kiro Crew in the sister project.
   - Custom agents: daemon-it and daemon-board, with the builder agent that wrote the code.
   - Hooks: the builder's preToolUse guard (tools/hooks/guard.cjs, docs/kiro-log/hooks.jsonl) and the fast stop suite.
   - Specs: .kiro/specs/*, the game's spec mapped to its tests.
   - Steering: daemon.md, product.md, tech.md, build-with-kiro.md.
   - MCP: none in this repo. Say so plainly, with a pointer to the sister project's MCP.
   - PBT: the rules engine's fairness tests in test/mystery.test.js; check whether any are property-style and say exactly what exists.
   - Powers: none.
   Open with a dated "who did what": the game was written with Claude Code Nov 23 - Dec 1 in the Serenade repo (commits 22d49f8..ed508c9). On Dec 3 at 20:02, Kiro CLI rebuilt its AI layer as Kiro agents in 5 parallel builds (docs/kiro-log). The live proof is docs/evidence/ai_calls-2026-12-03-live-proof.jsonl: count its rows and providers. Never claim Kiro wrote the original game.
2. docs/SUBMISSION.md, with Devpost's sections:
   - name, a tagline of 60 characters or fewer;
   - category Frankenstein (old 2013 boards + a rules engine + Kiro agents that lie + a Lovecraftian web game);
   - a 400–600-word description (Inspiration, What it does, How we built it, Challenges, Accomplishments, What we learned, What's next);
   - built-with tags (at most 25);
   - testing instructions: npm install && npm start, open http://localhost:8290/; offline MYSTERY_AI=test; a 2-minute path: start, sleep, ask a witness, accuse;
   - URLs as placeholders.
Touch only KIRO.md and docs/SUBMISSION.md.
