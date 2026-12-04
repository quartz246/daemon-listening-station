# How Kiro was used in DAEMON

Labels: **[measured]** = read from a file in this repo or a command run on Dec 3 or Dec 4 2026. **[inferred]** = concluded from those files. **[not checked]** = stated by the team, no proof in this repo. Times are the build machine's clock (UTC−7). Commit hashes are as of Dec 4 2026, 09:05; the history was rewritten once that morning, so older notes may cite other hashes [measured: `git log` before and after].

## Who did what

| When | Who | What |
|---|---|---|
| Nov 30 – Dec 1 2026 | the team, with another AI coding assistant | Wrote the game in the Serenade for the Abandoned repo, commits `22d49f8..ed508c9`: rules engine, its tests, page, server, and an AI layer that called another assistant's CLI (`claude -p`). Source: commit `7910190`'s message and the README [measured]. The commits themselves are not in this repo [not checked]. |
| Dec 3, 20:01 | the team | Commit `7910190` split DAEMON into this repo, with the builder agent, `build-with-kiro.md`, `tools/hooks/guard.cjs` and `tools/kiro-task.sh` [measured]. |
| Dec 3, 20:02 – 20:08 | Kiro CLI 3.8.1, `builder` agent | Rebuilt the AI layer as Kiro agents and made the repo stand alone in 5 headless runs (`docs/kiro-log/`) [measured]. 4 started in parallel within 5 s and took 144–336 s; the 5th (daemon-guardtest, 37 s) started at 20:08, after they ended [measured]. |
| Dec 3, 20:08 – 20:12 | daemon-it, daemon-board | The live proof below [measured]. |
| Dec 3, 20:13 | the team | Commit `525e900` holds Kiro's runs: +426/−67 lines in `server/`, `test/`, `web/` and +466 in `.kiro/` [measured]. |
| Dec 3, 20:13 – 20:19 | `builder` | 2 runs in parallel: daemon-label (39 s, the startup line says `ai=kiro`) and daemon-writeup (370 s, the first `KIRO.md` and `docs/SUBMISSION.md`); 125 of 125 tests after each [measured]. Commit `b05d1db` [measured]. |
| Dec 4, 01:39 | `builder` | title-fine-print (34 s): the title's fine print says the minds are Kiro agents, plus a test; 126 of 126 [measured]. Commit `65e6888` [measured]. |
| Dec 4, 08:00 – 08:23 | `builder` | pages-1 (648 s, spec daemon-pages tasks 1–6: the static build, the browser game host, the line bank maker) and look-a (1,283 s, spec daemon-look Run A: the room) in parallel. 149 of 149 and 154 of 154 tests after them [measured]. A person then ran `tools/make-lines.mjs` (the calls below) [inferred: the prompts forbid Kiro to call it, and the log exists]. Commit `c03beb4`: 29 files, +2,843/−268 [measured]. |
| Dec 4, 08:26 – 08:48 | `builder` | look-b (547 s, Run B: title, night, IT and end screens), voices (466 s, daemon-pages tasks 7–11: voice clips for the static page) and look-c (754 s, Run C: the screenshot fixes, the door removed from the look, the four-line how to play), overlapping. look-b ended with 157 of 158; Kiro's own run in look-b saw 158 of 158, so the one failure was likely the voices run's work in progress [inferred]. voices ended 166 of 166, look-c 176 of 176 [measured]. A person then ran `tools/make-voices.mjs` [inferred, as above]. Commit `b109fe2`: 719 files (690 of them voice clips), +3,359/−187 [measured]. |
| Dec 4, 08:52 – 09:06 | `builder` | look-d (810 s, Run D: second screenshot fixes: the title recomposed, a subtitle strip on short screens, a legend "What the lights mean"); 184 of 184 [measured]. Not committed at the time of writing [measured: `git status`]. |
| Dec 4, 09:01 – | `builder` | docs-2: these documents, spec daemon-docs-2 [measured]. |

On Dec 4 a person and another AI coding assistant wrote the run prompts and reviewed screenshots between runs; Kiro CLI's `builder` agent wrote the code [measured: each run's `prompt.md` asks for the work, and its `summary.md` lists the files changed]. Specs daemon-pages and daemon-look were first drafted on Dec 4 2026 by a person with another AI coding assistant, extended by Kiro during runs look-c, look-d and voices, and rewritten in full by Kiro (run specs-kiro) from the code as built [measured: the first line of each spec's `requirements.md` and the run prompts in `docs/kiro-log/`]. One small page fix, one line per camera sight line on the map in `web/app.js`, was made by hand at the owner's order [not checked: no file records it]. Parallel runs share files, so a run's list of changed files can include another run's edits [measured: each `summary.md` says so].

Kiro did not write the original game. The rules engine `server/mystery.js` and its 14 tests predate Kiro's runs, which did not change them [measured: `git log` shows only `7910190` for both files].

**Live proof.** `docs/evidence/ai_calls-2026-12-03-live-proof.jsonl` has 9 rows, all `provider: "kiro"` and `ok: true`, 0 `claude-fallback` [measured]. daemon-it made 3 `killerPlan` calls; daemon-board made 3 `lastWordsLine` and 3 `speak` calls. Calls took 4,414–7,340 ms, median 4,902 [measured]. There is no live row for `killerLie` (IT's forged recording) or `itFinal` [measured].

## 1. IDE, CLI, Web, Crew

**Kiro CLI only** in this repo: the runs used `kiro-cli chat --no-interactive --agent builder` (each `summary.md`), and the game itself calls `kiro-cli chat --no-interactive --agent <name>` from `server/mystery-ai.js` and `tools/make-lines.mjs` [measured]. Kiro Crew is not used in this repo; it was used in the sister project, Serenade for the Abandoned [not checked].

## 2. Custom agents

In `.kiro/agents/` [measured]:

- **daemon-it** is IT. It picks each night's plan from the engine's top-ranked legal plans, forges its recording when questioned, and speaks its final line.
- **daemon-board** is an innocent mind. It answers the detective, speaks the victim's last words, and voices IT in public, since IT sounds like the mind it wears. Its prompt holds all 7 personas.
- Both have `tools: []` and `mcpServers: {}`, and load only `.kiro/steering/daemon.md`. The engine computes every fact; the agent chooses an option and phrases a line, and `killerPlan` re-checks the choice with `validPlan()` [measured].
- If Kiro fails or passes 25 s, a second assistant (the `claude` binary) answers as a logged fallback, and the log row says `claude-fallback`. `test/mystery-ai.test.js` checks this with fake binaries; a real fallback was never run [measured].
- **builder** made every code change in the runs, with shell, read, write, grep and glob, no MCP, and all steering files loaded [measured].

## 3. Hooks

Wired in `builder.json`, all running `tools/hooks/guard.cjs` [measured]:

- **preToolUse on shell** blocks service restarts (except dev services tune-lab and violin-worker), board deploys and flashes, board connections, and state-changing requests to the live hub's ports. `test/guard.test.js` checks 54 commands that must be blocked and 28 that must pass [measured].
- **stop** runs the fast suite, `node --test test/*.test.js` [measured].
- **agentSpawn** logs and prints `git status`; **postToolUse** on write skips here, since its targets (board and heart files) are not in this repo [measured].
- Every firing is logged to `docs/kiro-log/hooks.jsonl`. At `525e900`: 102 rows. On Dec 4 at 09:03: 416 rows, 297 shell commands allowed, 0 blocked, 91 writes skipped, 15 spawns, 13 stops [measured].

`tools/kiro-task.sh` saves each run's prompt, output, changed files, test result and ticked tasks. The first 4 runs ended with the same 2 failing tests, copied from Serenade and failing before they started; the 5th fixed them for this repo, giving 125 of 125 [measured]. `node --test test/*.test.js` passes 184 of 184 on Dec 4 [measured].

## 4. Specs

`.kiro/specs/` has 8 specs, each with EARS requirements, design and tasks [measured]:

| Spec | Requirements | Tasks done / open |
|---|---|---|
| daemon-game | 43 | 14 / 5 |
| daemon-server | 14 | 6 / 0 |
| daemon-kiro-agents | 10 | 6 / 0 |
| daemon-docs | 10 | 6 / 0 |
| daemon-page | 9 | 5 / 0 |
| daemon-pages | 9 (60 acceptance criteria) | 14 / 0 |
| daemon-look | 11 (57 acceptance criteria) | 28 / 0 |
| daemon-docs-2 | 10 | 6 / 0 |

**daemon-game** writes down the existing rules after the fact. Each requirement ends with its proof: a test in `test/mystery.test.js` or a line in `server/mystery.js`. 27 of 43 cite a test; the other 16 cite code only and say "No test" where there is a gap [measured]. The 5 open tasks are those gaps: naps, IT kept out of public messages, the reveal, the "not a ring" layout check, and a missing simulator file [measured].

**daemon-pages** is the static build. **daemon-look** is the page's new look, in four runs (A: the room, B: title, night, IT and end screens, C and D: fixes after screenshots); each later run first added its requirements and tasks to the spec, then built them [measured: the prompts and `tasks.md`].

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

They have no generators, no shrinking and no fixed seed (`Math.random`), so a failure cannot be replayed exactly [measured]. The fairness check, run 3 times outside the test on Dec 3, gave 1,985, 1,989 and 1,989 of 2,000 (99.3–99.5%) [measured]. The other 10 tests use fixed examples [measured].

## 8. Powers

None [measured: no Powers in `.kiro/`].

## 9. The public demo: line bank and voices

https://daemon-game.pages.dev/ answered HTTP 200 on Dec 4, and its fine print says the minds' lines were written ahead of time by Kiro agents and that the repo runs the agents live [measured: a GET of the page]. Who deployed it is not recorded in this repo [not checked].

It is the static build of spec daemon-pages (`npm run pages:build`, `tools/pages-build.mjs`). The rules engine runs in the browser, a byte-for-byte copy that the build checks. `deploy/pages/local.js` ports the server's game loop. IT plays the engine's best-ranked plan; no model runs on that page [measured]. Played from the repo, the Kiro agents run live [measured: `server/mystery-ai.js`].

**The line bank** (`deploy/pages/lines.json`) was written by the game's own agents through `tools/make-lines.mjs` [measured]. `docs/evidence/lines-calls.jsonl` has 10 calls, all `ok`: 8 to daemon-board (one per mind, plus a retry for Amber after one line was dropped) and 2 to daemon-it (taunts, final words). The calls kept 221 lines and dropped 1, and took 7,714–10,052 ms each [measured]. The bank holds 220 lines: 79 lead-ins for awake, asleep and static answers, 95 last words, 16 final lines for IT and 30 taunts [measured]. The facts in every answer are the engine's sentence, added after the lead-in [measured: `deploy/pages/local.js`].

**The voices** (`deploy/pages/voices/`) are 690 mp3 clips made by `tools/make-voices.mjs` with the voices of `server/tts.js` (OpenAI text-to-speech, model `gpt-4o-mini-tts` by default) [measured]. `docs/evidence/voices-calls.jsonl` has 690 calls, 37,000 characters, 59.5 MB of audio, 711–7,963 ms per call, median 1,334: 78 per mind (128 for Amber, whose bank is larger), 46 for IT and 48 for the narrator [measured]. `deploy/pages/voices.json` lists the same 690 ids [measured].
