# DAEMON

Seven minds live in seven old Intel Galileo boards in a dark warehouse aisle, and one of them is IT.
Each night IT slips into another machine wearing a stolen colour and erases that mind; each morning you pull 3 camera recordings, read the lights, and catch IT in its lies.
Name IT before only two minds are left. A detective game for Kiroween 2026, where every AI decision is made by a Kiro agent.

## Play
```
npm install && npm start
```
Open http://localhost:8290/ (the server listens on 127.0.0.1; change the port with `PORT`).

The AI calls need `kiro-cli` installed and logged in. To play offline, with no model at all:
```
MYSTERY_AI=test npm start
```
Offline, IT plays the rules engine's best-ranked option and every mind speaks its plain facts.

Voices are optional: with `OPENAI_API_KEY` set (or a local Piper install) each mind speaks aloud; `TTS=off` turns them off.

The boards in the game are simulated, and the page says so.

## How to play
- Each machine's camera watches two other machines. A light ON at the hour of an erasing means that mind was at home: it is not IT.
- IT must leave home to erase, so its light goes OFF. Innocent minds also nap one hour a night, light off.
- The victim's last words always clear one innocent.
- IT learns a trick a night: static on one camera from night 2, a broken bulb and its own fake blinking light from night 3. Only a steady light clears a mind.
- You have your own camera by the door. Aim it at one machine each night.
- Tick "not IT" on the suspects board as you clear minds. A wrong accusation erases an innocent.
- At the end the game shows everything: who IT was, what it planned each night, and every light, hour by hour.

## How Kiro powers it
- **Two game agents** in `.kiro/agents/`, both with no tools: `daemon-it` is IT. It plans each night, forges its recordings when questioned, and speaks its taunts and its final line. `daemon-board` is an innocent board's mind. It answers the detective from what its camera saw, speaks the victim's last words, and also speaks IT's answers, because in public IT sounds like the mind it wears. The rules engine computes every fact and every legal option; the agent only chooses among those options and phrases the line. Every AI call is logged to `data/ai_calls.jsonl` with the provider (`kiro`, or `claude-fallback` when Kiro fails). This is spec `daemon-kiro-agents`.
- **Steering** in `.kiro/steering/`: `product.md` (what DAEMON is, who it is for, the voice), `tech.md` (stack and files), `daemon.md` (game facts shared by both agents) and `build-with-kiro.md` (the rules for building).
- **Specs** in `.kiro/specs/`: `daemon-game` is the game's rules in EARS, each requirement mapped to the test or code line that proves it. `daemon-server`, `daemon-kiro-agents`, `daemon-page` and `daemon-docs` are the Dec 3 build tasks.
- **Kiro writes the code.** The `builder` agent (`.kiro/agents/builder.json`) makes every code change, from a spec task. `tools/kiro-task.sh <slug> "<task>"` runs one task headless with Kiro CLI and leaves evidence in `docs/kiro-log/<UTC>-<slug>/`: the prompt, Kiro's output with secrets redacted, and a summary of the files changed, the test result and the spec tasks ticked. The builder's hooks (`tools/hooks/guard.cjs`) block restarts of any service except the dev services tune-lab and violin-worker, board deploys and flashes, connections to the boards, and state-changing requests to the live hub's ports, and log every firing to `docs/kiro-log/hooks.jsonl`.

## Tests
```
npm test
```
This runs `node --test test/*.test.js`. `test/mystery.test.js` checks the rules: the cameras, the mask, last words, the 3 questions, IT's lies, the tricks, the door camera, and a fairness check over 2000 random games (IT stays findable in more than 95% of them). `test/guard.test.js` checks the builder's hooks.

## History
DAEMON was built inside the Serenade for the Abandoned repo, https://github.com/quartz246/serenade-for-the-abandoned, in commits 22d49f8 to ed508c9 (Nov 30 to Dec 1 2026). It was split into this repo in commit 126139f with its rules engine, tests, AI layer, server and page as they were, plus the Kiro build tools.

An earlier version of DAEMON had a different game: a Kiro ghost that moved between boards by writing spells, token by token, driven over ACP. Its agent, steering, fairness spec and hook are kept for reference, unchanged and not loaded, in `archive/daemon-ghost-kiro/`, with its README at `archive/README-daemon-ghost.md`.

## License
MIT. See `LICENSE`.
