# DAEMON: final text for Devpost

Each field below is in its own block, ready to copy. Every number comes from a file in this repo or a command run on Dec 4 2026; `KIRO.md` gives the source of each one and labels it measured, inferred or not checked.

## Project name
```
DAEMON
```

## Pitch / tagline
56 characters.
```
A detective game where one machine is a lying Kiro agent
```

## About the project
774 (745 without the seven headings) words.
```
## Inspiration
Seven researchers upload their minds into seven old Intel Galileo boards in a dark warehouse aisle. For nine years they listen to the noise inside their chips. Then the noise listens back. We wanted horror that a child of 8 can play: no blood, only static, hum, wrong colours, and a light that should be on and is not. We also wanted a liar that cannot cheat. The AI may lie in the story, but it must never invent the facts.

## What it does
You are the detective. One of the seven minds is IT. Each night IT leaves its machine, so its light goes off. It slips into another machine wearing a stolen colour and erases that mind. Each morning you watch 3 camera videos and read the lights. A light on at the hour of the erasing means that mind was at home, so it is not IT. You tick "not IT" on the suspects board. IT lies when you question it, and it learns one trick a night: static on a camera from night 2, then a broken bulb and its own fake blinking light from night 3. You win by naming IT. IT wins when only two minds are left. At the end the game shows everything, hour by hour.

You can play it at https://daemon-game.pages.dev/ with no install. That page is a static build. The same rules engine runs in the browser. The minds' lines come from a bank that the game's own Kiro agents wrote ahead of time, IT plays the engine's best-ranked plan, and the voices are clips made ahead of time with the live game's text-to-speech voices. Played from the repo with npm start, the Kiro agents run live.

## How we built it
The game was first written on Nov 30 and Dec 1 2026 inside the repo of our other entry, Serenade for the Abandoned, and split into its own repo on Dec 3. From then on, Kiro CLI's builder agent wrote the code in 14 headless runs. A person and another AI coding assistant wrote the specs and the run prompts and reviewed screenshots between runs. One small page fix, one line per camera sight line on the map, was made by hand at the owner's order.

A rules engine decides every fact. Two Kiro agents with no tools do the talking: daemon-it is IT, and daemon-board speaks for each innocent mind. The engine gives IT a ranked list of legal plans; the agent picks one and the code checks the pick again. Each run left its prompt, output, changed files and test result in docs/kiro-log/.

On Dec 4 Kiro built the static demo (spec daemon-pages) and a new look for the page (spec daemon-look): boards drawn as circuit boards, a wide shot of the aisle, a four-line how to play, and a phone layout.

## Challenges we ran into
The model must lie in character without making up facts, so the facts never come from the model. The game must stay fair: in a test over 2,000 random games, IT must stay findable in more than 95% of them. The static demo has no server and no model, so the agents wrote a bank of lines ahead of time, and a checker drops any lead-in that carries a name, a colour or an hour. The engine then adds the true fact sentence. Parallel Kiro runs touched shared files, so their logs cannot always say which run changed what.

## Accomplishments that we're proud of
In a recorded live game, all 9 AI calls went to Kiro agents, with 0 fallbacks. All 184 tests pass. The fairness check found IT in 99.3% to 99.5% of 2,000 games over 3 runs. The game's 43 rules are written as EARS requirements, each tied to the test or code line that proves it. The demo's 220 lines were written by the game's own agents in 10 Kiro calls, and its 690 voice clips use the same voices as the live game.

## What we learned
Let the engine own the truth and let the agent own the voice. Writing the rules spec after the fact paid off: 16 of the 43 rules had no test, and the spec says so. Headless runs that save their own evidence are easy to review. Screenshots between runs found layout faults that tests could not see.

## What's next
Wire in a real Galileo board, since the boards are simulated today. Add the 5 missing tests in the game spec. Give the random-game tests fixed seeds. Record live calls for IT's forged recordings and its final line.
```

## Built with
20 tags.
```
kiro, kiro-cli, kiro-agents, kiro-hooks, kiro-specs, kiro-steering, ears, node.js, javascript, html5, css3, canvas, svg, websockets, ws, node-test, openai-tts, cloudflare-pages, google-fonts, bash
```

## Testing instructions
```
Public demo, no install, about 2 minutes: https://daemon-game.pages.dev/ (sound on).
On this page the minds' lines were written ahead of time by the Kiro agents daemon-it and daemon-board, IT plays the engine's best-ranked plan, and the voices are clips made ahead of time. No model runs while you play.

1. Press Play. Night 1 runs, and the morning says who was erased and at what hour.
2. The monitor shows a wide shot of the aisle: all seven machines and their lights.
3. Tap a machine on the aisle map. The monitor now shows that machine's camera.
4. Press "📼 Watch" to see what its camera saw at that hour. A light ON means that mind was at home. You get 3 videos each morning.
5. On the suspects board, tap "☐ not IT" beside each mind a light ON has cleared.
6. Press "🌙 Sleep · next night" and watch again.
7. When you are sure, press "I know who IT is!" and pick a mind. The game shows who IT was, its plan for each night and every light, hour by hour.

From the repo, with the Kiro agents live (Node 22, kiro-cli installed and logged in):
  npm install && npm start
  open http://localhost:8290/
Here daemon-it plans each night and forges its recordings, and daemon-board phrases every answer, during the game. Each call is logged to data/ai_calls.jsonl.

Offline, no model: MYSTERY_AI=test npm start (add TTS=off for no voices).
Build the static demo: npm run pages:build (writes dist/).
Tests: npm test (184 tests).
```

## Kiro write-up
```
Kiro CLI wrote the code and Kiro agents play the game. All evidence is in the repo.

Specs. .kiro/specs/ has 8 specs, each with EARS requirements, a design and tasks. daemon-game writes down the rules: 43 requirements, each naming the test or code line that proves it (27 cite a test, 16 say "No test"). daemon-server (14 requirements), daemon-kiro-agents (10), daemon-page (9) and daemon-docs (10) were the Dec 3 work. daemon-pages (26 requirements, 11 tasks done) is the static demo, and daemon-look (45 requirements, 29 tasks done, in four runs) is the page's new look. Every run started from a spec task and ticked it.

Steering. .kiro/steering/ has product.md (what DAEMON is, who it is for, the voice), tech.md (stack and files), daemon.md (the game world shared by the two game agents, with voice rules for a child of 8) and build-with-kiro.md (Kiro writes every code change from a spec task, never weakens a test, never touches hardware or live services).

Custom agents. .kiro/agents/ has three. builder writes the code, with shell, read, write, grep and glob and all steering loaded. daemon-it is IT: it picks each night's plan from the engine's ranked legal plans, forges its recording when questioned, and speaks its taunts and final line. daemon-board speaks for every innocent mind. Both game agents have no tools and load only daemon.md.

Hooks. builder.json wires tools/hooks/guard.cjs. preToolUse on shell blocks service restarts (except two dev services), board deploys and flashes, board connections and state-changing requests to the live hub's ports; test/guard.test.js checks 54 commands that must be blocked and 28 that must pass. A stop hook runs node --test test/*.test.js. Every firing is logged to docs/kiro-log/hooks.jsonl: 416 rows on Dec 4, 297 shell commands allowed, 0 blocked.

Headless CLI runs. tools/kiro-task.sh runs one task with kiro-cli chat --no-interactive --agent builder and saves the prompt, the output with secrets redacted, the changed files, the test result and the ticked tasks in docs/kiro-log/<UTC>-<slug>/. There are 14 runs: 7 on the evening of Dec 3 and 7 on Dec 4 (build machine's clock, UTC-7), often in parallel. The six of Dec 4 from 15:00 UTC are pages-1, look-a, look-b, voices, look-c and look-d. A person and another AI coding assistant wrote the prompts and reviewed screenshots between runs. One small page fix was made by hand at the owner's order.

The agents inside the game. Played from the repo, server/mystery-ai.js calls kiro-cli chat --no-interactive --agent daemon-it or daemon-board for every AI decision. The engine computes every fact and legal option; the agent only chooses and phrases, and the code re-checks IT's plan. If Kiro fails or takes over 25 s, a second assistant answers as a logged fallback (provider "claude-fallback"). A recorded live game had 9 calls, all Kiro, 0 fallbacks. For the public demo, tools/make-lines.mjs called the same two agents 10 times ahead of time and kept 220 checked lines in deploy/pages/lines.json (docs/evidence/lines-calls.jsonl).

Not used in this repo: MCP (all three agents set mcpServers to {}), Kiro Crew, and Powers.
```

## Pre-existing work and third-party disclosure
```
Pre-existing work: DAEMON was first written on Nov 30 and Dec 1 2026 inside the repository of our other entry, Serenade for the Abandoned (commits 22d49f8 to ed508c9), with another AI coding assistant. It was split into its own repository on Dec 3 2026, with its rules engine, tests, AI layer, server and page as they were. The rules engine and its 14 rules tests have not changed since. Every code change after the split was made by Kiro CLI's builder agent, apart from one small hand fix to the map. An earlier, different version of the game (a Kiro ghost driven over ACP) is kept unchanged in archive/ for reference and is not loaded.

Third-party:
- ws (npm package, MIT, version 8.23.1 installed), the only dependency, for the game's WebSocket.
- Fonts: the page loads IM Fell English, IM Fell English SC, Special Elite and VT323 from Google Fonts, with local system fonts as fallback.
- Voices: OpenAI text-to-speech (model gpt-4o-mini-tts by default) speaks the lines in the live game when OPENAI_API_KEY is set, and made the 690 voice clips of the public demo ahead of time. Piper, a local text-to-speech program, is an optional fallback in the live game if installed.
- Hosting: the public demo is served as static files from Cloudflare Pages.
- Fallback: if a Kiro call fails, a second assistant answers as a logged fallback. It was never needed in the recorded live game.
```

## Category
```
Frankenstein. DAEMON stitches together four parts that were never meant to meet: old Intel Galileo boards (discontinued 2017), simulated in this build, and the page says so; a frozen, deterministic rules engine that decides every fact; Kiro agents that lie (daemon-it plays the killer and forges its camera recording, while daemon-board speaks for each frightened mind); and a Lovecraftian detective game in the browser, written for players from about 8 years old.
```

## Links
```
Demo: https://daemon-game.pages.dev/
GitHub repo: https://github.com/quartz246/daemon-listening-station
Video: https://youtu.be/8roJZlOjSEc
```

## Images
Five stills, 1800×1200, in `docs/stills/` (taken from the static build in headless Chrome):

| File | Caption |
|---|---|
| `docs/stills/1-title.png` | The title: seven old machines, one light each, and the four rules. |
| `docs/stills/2-aisle.png` | Morning. The monitor shows the whole aisle; tap a machine to look through its camera. |
| `docs/stills/3-video.png` | A camera's video of the moment a mind was erased: which lights were on. |
| `docs/stills/4-suspects.png` | After three videos: the suspects board fills in, and the detective ticks who is not IT. |
| `docs/stills/5-end.png` | The end: who IT was, and what really happened each night, hour by hour. |
