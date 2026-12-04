# DAEMON: Devpost submission

Every number below comes from a file in this repo or a command run on Dec 3 or Dec 4 2026. Sources are in `KIRO.md`, which labels each claim measured, inferred or not checked. The text ready to paste into Devpost is in `docs/DEVPOST_PASTE_FINAL.md`.

## Name
DAEMON

## Tagline
Seven old boards. One mind is IT, a Kiro agent that lies.

## Category
**Frankenstein.** DAEMON stitches together four parts that were never meant to meet:
- old Intel Galileo boards (discontinued 2017), simulated in this build, and the page says so;
- a frozen, deterministic rules engine (`server/mystery.js`) that decides every fact;
- Kiro agents that lie: `daemon-it` plays the killer and forges its camera recording, while `daemon-board` speaks for each frightened mind;
- a Lovecraftian detective game in the browser, written for players from about 8 years old.

## Description

### Inspiration
Seven researchers upload their minds into seven old Intel Galileo boards in a dark warehouse aisle. For nine years they listen to the noise inside their chips, and then the noise listens back. We wanted horror a child can play: no blood, only static, hum, wrong colours, and a light that should be on and is not. We also wanted a liar that cannot cheat. The AI may lie in the story, but it must never get to invent the facts.

### What it does
You are the detective. One of the seven minds is IT. Each night IT leaves its machine, so its light goes off. It slips into another machine wearing a stolen colour and erases that mind. Each morning you watch 3 camera videos, read the lights, and tick "not IT" on the suspects board. A light on at the hour of the erasing clears a mind. IT lies when you question it. It learns one trick a night: static on a camera from night 2, then a bad bulb and its own fake blinking light from night 3. Name IT before only two minds remain. At the end the game shows everything, hour by hour.

You can play it in the browser at https://daemon-game.pages.dev/. That page is a static build: the same rules engine runs in the browser, the minds' lines come from a bank written ahead of time by the game's Kiro agents, IT plays the engine's best-ranked plan, and the voices are clips made ahead of time with the live game's text-to-speech voices. Played from the repo, the Kiro agents run live.

### How we built it
The team wrote the game with another AI coding assistant from Nov 30 to Dec 1 2026, inside the Serenade for the Abandoned repo (commits 22d49f8 to ed508c9). On Dec 3 we split it into this repo. Then Kiro CLI's `builder` agent rebuilt the AI layer as Kiro agents in 5 headless runs, the first 4 in parallel. On Dec 4 it built the static demo (spec `daemon-pages`) and rebuilt the page's look (spec `daemon-look`) in 6 runs from 08:00 (UTC−7). A person and another AI coding assistant wrote the specs and reviewed screenshots; Kiro wrote the code. One small page fix (one line per camera sight line on the map, `web/app.js`) was made by hand at the owner's order. Each run left its prompt, output, changed files and test result in `docs/kiro-log/`. The engine computes every legal option. `daemon-it` and `daemon-board` have no tools and only choose among those options and phrase the lines. A preToolUse hook guards the builder's shell, and a stop hook runs the tests.

### Challenges we ran into
The model must lie in character without making up facts. The engine therefore ranks IT's legal plans, the agent picks one, and the code checks the pick again. The game also has to stay fair: in a test over 2,000 random games, IT must stay findable in more than 95% of them. The static demo has no server and no model, so the agents wrote a bank of lines ahead of time, and a checker drops any line that carries a name, a colour or an hour. Parallel runs touched shared files, so their logs cannot say which run changed what.

### Accomplishments that we're proud of
In a live game, all 9 AI calls went to Kiro agents, with 0 fallbacks. All 184 tests pass. The fairness check found IT in 99.3% to 99.5% of 2,000 games over 3 runs. The game's 43 rules are written as EARS requirements, each tied to the test or code line that proves it. The public demo needs no install, and its 220 lines were written by the game's own Kiro agents in 10 calls.

### What we learned
Let the engine own the truth and let the agent own the voice. Writing the spec after the fact paid off: 16 of the 43 rules had no test, and the spec says so. Headless Kiro runs that save their own evidence make the work easy to review. Screenshots between runs found layout faults that the tests could not.

### What's next
Wire in a real Galileo board, since the boards are simulated today. Add the 5 missing tests in the game spec. Give the random-game tests fixed seeds. Record live calls for IT's forged recordings and its final line, which the live proof does not cover yet.

## Built with
kiro, kiro-cli, kiro-agents, kiro-hooks, kiro-specs, kiro-steering, ears, node.js, javascript, html5, css3, canvas, svg, websockets, ws, node-test, openai-tts, cloudflare-pages, google-fonts, bash

## Testing instructions

**Public demo (no install), about 2 minutes:** open https://daemon-game.pages.dev/ in a browser, with sound on. On this page the minds' lines were written ahead of time by the Kiro agents daemon-it and daemon-board, IT plays the engine's best-ranked plan, and the voices are clips made ahead of time. No model runs while you play.
1. Press **Play**. Night 1 runs, and the morning says who was erased and at what hour.
2. The monitor shows a wide shot of the aisle: all seven machines and their lights.
3. Tap a machine on the aisle map. The monitor now shows that machine's camera.
4. Press **📼 Watch** to see what its camera saw at that hour. A light ON means that mind was at home. You get 3 videos each morning.
5. On the suspects board, tap **☐ not IT** beside each mind a light ON has cleared.
6. Press **🌙 Sleep · next night** to run the next night, and watch again.
7. When you are sure, press **I know who IT is!** and pick a mind. The game then shows who IT was, its plan for each night and every light, hour by hour.

**From the repo, with live Kiro agents** (needs Node 22, and `kiro-cli` installed and logged in):
```
npm install && npm start
```
Open http://localhost:8290/. The server listens on 127.0.0.1; set `PORT` to change it. Here daemon-it plans each night and forges its recordings, and daemon-board phrases every mind's answer, during the game. Each call is logged to `data/ai_calls.jsonl`.

**Offline, with no model at all:**
```
MYSTERY_AI=test npm start
```
IT then plays the engine's best-ranked plan, and every mind states its plain facts. Add `TTS=off` to turn the voices off.

**Static build:** `npm run pages:build` writes the demo site to `dist/`.

**Tests:** `npm test` runs 184 tests.

## URLs
- Live demo: https://daemon-game.pages.dev/
- Repo: https://github.com/quartz246/daemon-listening-station
- Video: https://youtu.be/8roJZlOjSEc
