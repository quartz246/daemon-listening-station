# DAEMON: Devpost submission

Every number below comes from a file in this repo or a command run on Dec 3 2026. Sources are in `KIRO.md`, which labels each claim measured, inferred or not checked.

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
You are the detective. One of the seven minds is IT. Each night IT leaves its machine, so its light goes off. It slips into another machine wearing a stolen colour and erases that mind. Each morning you pull 3 camera recordings, read the lights, and tick "not IT" on the suspects board. A light on at the hour of the erasing clears a mind. IT lies when you question it. It learns one trick a night: static on a camera from night 2, then a bad bulb and its own fake blinking light from night 3. Name IT before only two minds remain. At the end the game shows everything, hour by hour.

### How we built it
The team wrote the game with Claude Code from Nov 23 to Dec 1 2026, inside the Serenade for the Abandoned repo (commits 22d49f8 to ed508c9). On Dec 3 we split it into this repo. Then Kiro CLI's `builder` agent rebuilt the AI layer as Kiro agents in 5 headless builds, the first 4 in parallel. Each build started from a spec in `.kiro/specs/` and left its prompt, output, changed files and test result in `docs/kiro-log/`. The engine computes every legal option. `daemon-it` and `daemon-board` have no tools and only choose among those options and phrase the lines. A preToolUse hook guards the builder's shell, and a stop hook runs the tests.

### Challenges we ran into
The model must lie in character without making up facts. The engine therefore ranks IT's legal plans, the agent picks one, and the code checks the pick again. The game also has to stay fair: in a test over 2,000 random games, IT must stay findable in more than 95% of them. Parallel builds touched shared files, so their logs cannot say which build changed what. Two hook tests copied from Serenade failed here until the fifth build fixed them.

### Accomplishments that we're proud of
In a live game, all 9 AI calls went to Kiro agents, with 0 fallbacks. All 125 tests pass. The fairness check found IT in 99.3% to 99.5% of 2,000 games over 3 runs. The game's 43 rules are written as EARS requirements, each tied to the test or code line that proves it.

### What we learned
Let the engine own the truth and let the agent own the voice. Writing the spec after the fact paid off: 16 of the 43 rules had no test, and the spec says so. Headless Kiro runs that save their own evidence make the work easy to review.

### What's next
Wire in a real Galileo board, since the boards are simulated today. Add the 5 missing tests in the game spec. Give the random-game tests fixed seeds. Record live calls for IT's forged recordings and its final line, which the live proof does not cover yet.

## Built with
kiro, kiro-cli, kiro-agents, kiro-hooks, kiro-specs, kiro-steering, ears, claude-code, claude, node.js, javascript, html5, css3, canvas, svg, websockets, ws, node-test, openai-tts, piper, bash

## Testing instructions

Needs Node 22.

```
npm install && npm start
```
Open http://localhost:8290/. The server listens on 127.0.0.1; set `PORT` to change it. The AI calls need `kiro-cli` installed and logged in.

**Offline, with no model at all:**
```
MYSTERY_AI=test npm start
```
IT then plays the engine's best-ranked plan, and every mind states its plain facts. Add `TTS=off` to turn the voices off.

**A 2-minute path:**
1. **Start.** Press **Play**. Night 1 runs, and the morning shows who was erased and their last words.
2. **Sleep.** Press **🌙 Sleep · next night** to run night 2.
3. **Ask a witness.** Tap a machine on the aisle map, then press **📼 Watch** to pull its camera's recording of the kill hour. Its light shows who was home. You get 3 recordings each morning.
4. **Accuse.** Press **I know who IT is!** and pick a mind. The game then shows who IT was, its plan for each night and every light, hour by hour.

**Tests:** `npm test` runs 125 tests.

## URLs
- Repo: `<REPO_URL>`
- Video: `<VIDEO_URL>`
- Live demo: `<DEMO_URL>`
