# How Kiro was used in DAEMON

Labels: **[measured]** = read from a file in this repo or a command run on Dec 3 2026. **[inferred]** = concluded from those files. **[not checked]** = stated by the team, no proof in this repo. Times are the build machine's clock (UTC−7).

## Who did what

| When | Who | What |
|---|---|---|
| Nov 23 – Dec 1 2026 | the team, with Claude Code | Wrote the game in the Serenade for the Abandoned repo, commits `22d49f8..ed508c9`: rules engine, its tests, page, server, and an AI layer that called `claude -p`. Source: commit `126139f`'s message and the README [measured]. The commits themselves are not in this repo [not checked]. |
| Dec 3, 20:01 | the team | Commit `126139f` split DAEMON into this repo, with the builder agent, `build-with-kiro.md`, `tools/hooks/guard.cjs` and `tools/kiro-task.sh` [measured]. |
| Dec 3, 20:02 – 20:08 | Kiro CLI 3.8.1, `builder` agent | Rebuilt the AI layer as Kiro agents and made the repo stand alone in 5 headless builds (`docs/kiro-log/`) [measured]. 4 started in parallel within 5 s and took 144–336 s; the 5th (daemon-guardtest, 37 s) started at 20:08, after they ended [measured]. |
| Dec 3, 20:08 – 20:12 | daemon-it, daemon-board | The live proof below [measured]. |
| Dec 3, 20:13 | the team | Commit `e5764ba` holds Kiro's builds: +426/−67 lines in `server/`, `test/`, `web/` and +466 in `.kiro/` [measured]. |

Kiro did not write the original game. The rules engine `server/mystery.js` and its 14 tests predate Kiro's builds, which did not change them [measured: `git show --stat`].

**Live proof.** `docs/evidence/ai_calls-2026-12-03-live-proof.jsonl` has 9 rows, all `provider: "kiro"` and `ok: true`, 0 `claude-fallback` [measured]. daemon-it made 3 `killerPlan` calls; daemon-board made 3 `lastWordsLine` and 3 `speak` calls. Calls took 4,414–7,340 ms, median 4,902 [measured]. There is no live row for `killerLie` (IT's forged recording) or `itFinal` [measured].

## 1. IDE, CLI, Web, Crew

**Kiro CLI only** in this repo: the builds ran `kiro-cli chat --no-interactive --agent builder` (each `summary.md`), and the game itself calls `kiro-cli chat --no-interactive --agent <name>` from `server/mystery-ai.js` [measured]. Kiro Crew was used in the sister project, Serenade for the Abandoned [not checked].

## 2. Custom agents

In `.kiro/agents/` [measured]:

- **daemon-it** is IT. It picks each night's plan from the engine's top-ranked legal plans, forges its recording when questioned, and speaks its final line.
- **daemon-board** is an innocent mind. It answers the detective, speaks the victim's last words, and voices IT in public, since IT sounds like the mind it wears. Its prompt holds all 7 personas.
- Both have `tools: []` and `mcpServers: {}`, and load only `.kiro/steering/daemon.md`. The engine computes every fact; the agent chooses an option and phrases a line, and `killerPlan` re-checks the choice with `validPlan()` [measured].
- If Kiro fails or passes 25 s, Claude answers and the log row says `claude-fallback`. `test/mystery-ai.test.js` checks this with fake binaries; a real fallback was never run [measured].
- **builder** made every change in the Dec 3 builds, with shell, read, write, grep and glob, no MCP, and all steering files loaded [measured].

## 3. Hooks

Wired in `builder.json`, all running `tools/hooks/guard.cjs` [measured]:

- **preToolUse on shell** blocks service restarts (except dev services tune-lab and violin-worker), board deploys and flashes, board connections, and state-changing requests to the live hub's ports. `test/guard.test.js` checks 54 commands that must be blocked and 28 that must pass [measured].
- **stop** runs the fast suite, `node --test test/*.test.js` [measured].
- **agentSpawn** logs and prints `git status`; **postToolUse** on write skips here, since its targets (board and heart files) are not in this repo [measured].
- Every firing is logged to `docs/kiro-log/hooks.jsonl`. At `e5764ba`: 102 rows, 69 shell commands allowed, 0 blocked, 23 writes skipped, 5 spawns, 5 stops [measured].

`tools/kiro-task.sh` saves each build's prompt, output, changed files, test result and ticked tasks. The first 4 builds ended with the same 2 failing tests, copied from Serenade and failing before they started; the 5th fixed them for this repo, giving 125 of 125 [measured]. `npm test` still passes 125 of 125 [measured].

## 4. Specs

`.kiro/specs/` has 5 specs, each with EARS requirements, design and tasks [measured]:

| Spec | Requirements | Tasks done / open |
|---|---|---|
| daemon-game | 43 | 14 / 5 |
| daemon-server | 14 | 6 / 0 |
| daemon-kiro-agents | 10 | 6 / 0 |
| daemon-docs | 10 | 6 / 0 |
| daemon-page | 9 | 5 / 0 |

**daemon-game** writes down the existing rules after the fact. Each requirement ends with its proof: a test in `test/mystery.test.js` or a line in `server/mystery.js`. 27 of 43 cite a test; the other 16 cite code only and say "No test" where there is a gap [measured]. The 5 open tasks are those gaps: naps, IT kept out of public messages, the reveal, the "not a ring" layout check, and a missing simulator file [measured].

## 5. Steering

`.kiro/steering/` [measured]:

- `daemon.md`: the game world shared by daemon-it and daemon-board (minds, who sees whom, nights, tricks, voice rules for a child of 8). A test checks its camera layout against the engine.
- `product.md`: what DAEMON is, who it is for, the voice (Lovecraftian, never gory), honesty rules.
- `tech.md`: stack, files, agents, `MYSTERY_AI=test`.
- `build-with-kiro.md`: Kiro writes every code change from a spec task, never weakens a test, never touches hardware or live services.

## 6. MCP

This repo uses no MCP. All three agents set `mcpServers: {}` [measured]. An earlier DAEMON exposed the 7 boards as MCP tools (`.kiro/settings/mcp.json`, `server/mcp-boards.js`), described in `archive/README-daemon-ghost.md`; those files are not here [measured]. For MCP, see the sister project, github.com/quartz246/serenade-for-the-abandoned [not checked].

## 7. Property-based testing

No property-testing library: the only dependency is `ws` [measured]. Of the 14 tests in `test/mystery.test.js`, 4 check a rule over many random games, which is close to property testing [measured]:

- last words never name IT and always name a living mind (200 games);
- an "awake" lie is exposed by exactly the cameras that saw IT's light off (300 games);
- the best-ranked plan never leaves IT as the only suspect while the game can go on (300 games);
- fairness: with the full truth, IT is the only suspect left in more than 95% of 2,000 games.

They have no generators, no shrinking and no fixed seed (`Math.random`), so a failure cannot be replayed exactly [measured]. The fairness check, run 3 times outside the test, gave 1,985, 1,989 and 1,989 of 2,000 (99.3–99.5%) [measured]. The other 10 tests use fixed examples [measured].

## 8. Powers

None [measured: no Powers in `.kiro/`].
