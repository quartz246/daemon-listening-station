# Tasks: daemon-kiro-agents

- [x] 1. Write .kiro/steering/daemon.md with the shared game facts (R4)
- [x] 2. Write .kiro/agents/daemon-it.json and daemon-board.json with no tools; validate both with kiro-cli (R1, R2, R3, R4)
- [x] 3. Replace claude() in server/mystery-ai.js with Kiro first, Claude fallback, JSONL log (R5, R6, R7, R8, R9)
- [x] 4. Write test/mystery-ai.test.js with fake KIRO_BIN and CLAUDE_BIN (R10)
- [x] 5. Run node --test test/*.test.js and one real kiro-cli call per agent
- [x] 6. Make the server start line say ai=kiro (ai=test when MYSTERY_AI=test) instead of ai=claude
