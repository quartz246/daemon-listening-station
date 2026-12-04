# DAEMON

Seven minds live in seven old Intel Galileo boards in a dark warehouse aisle, and one of them is IT.
Each night IT slips into another machine wearing a stolen colour and erases that mind; each morning you pull 3 camera recordings, read the lights, and catch IT in its lies.
Name IT before only two minds are left. A detective game for Kiroween 2026, where every AI decision is made by a Kiro agent.

## Play in the browser (public demo)
https://daemon-game.pages.dev/ : no install, no login, no server.

This page is a static build of the game. What is the same and what is not:
- The same rules engine, `server/mystery.js`, runs in the browser, copied byte for byte.
- The minds' lines come from a bank written ahead of time by the game's own Kiro agents, `daemon-it` and `daemon-board` (`deploy/pages/lines.json`). The facts in each line still come from the engine.
- IT plays the engine's best-ranked plan. No model runs while you play.
- The voices are clips made ahead of time with the same text-to-speech voices as the live game (`deploy/pages/voices/`).

Played from the repo (`npm start`), the Kiro agents run live: IT chooses its plan and its lies, and every mind phrases its answer, during the game.

## Play from the repo (live Kiro agents)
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

## Build the static site
```
npm run pages:build
```
`tools/pages-build.mjs` writes the site to `dist/` (git-ignored): the files of `web/`, a byte-for-byte copy of `server/mystery.js`, the browser game host `deploy/pages/local.js`, the line bank and the voice clips. It rewrites the title's fine print and the footer of the copy in `dist/` so the page says its lines were written ahead of time. The build still works without the bank (the minds then speak the engine's plain facts) and without the clips (the page is silent).

The bank and the clips are made by two tools that a person runs:
- `node tools/make-lines.mjs` calls `kiro-cli chat --no-interactive --agent daemon-board` once per mind and `--agent daemon-it` twice for IT, checks every line (no names, colours or hours in a lead-in, no gory words, taunts at most 12 words) and logs each call to `docs/evidence/lines-calls.jsonl`. `--check` validates the bank without calling Kiro.
- `node tools/make-voices.mjs` renders every line the static game can speak with the voices of `server/tts.js`, needs `OPENAI_API_KEY` in the environment, and logs each call to `docs/evidence/voices-calls.jsonl`. `--dry-run` calls nothing.

This is spec `daemon-pages`.

## How to play
1. 💡 **Light ON** when someone was erased = that mind was at home. **Not IT.**
2. 🌙 **Light OFF** = asleep… or IT, out of its machine.
3. 📼 Watch **3 videos** each morning. Tick the minds that are **not IT**.
4. 🤥 **IT lies**, and learns a new trick each night. When you are sure, press **I know who IT is!**

Only two minds left = IT wins.

The game teaches the rest when it happens: the stolen colour, the victim's last words, your own camera, and IT's tricks (static on one camera from night 2, a broken bulb and its own fake blinking light from night 3). A wrong accusation erases an innocent. At the end the game shows everything: who IT was, what it planned each night, and every light, hour by hour.

## The page
Spec `daemon-look` rebuilt the page on Dec 4 2026: each board drawn as a circuit board with its coloured light, a wide shot of the aisle on the monitor until you tap a machine, the four-line how to play, a title scene of the aisle, and a layout for phones.

## How Kiro powers it
- **Two game agents** in `.kiro/agents/`, both with no tools: `daemon-it` is IT. It plans each night, forges its recordings when questioned, and speaks its taunts and its final line. `daemon-board` is an innocent board's mind. It answers the detective from what its camera saw, speaks the victim's last words, and also speaks IT's answers, because in public IT sounds like the mind it wears. The rules engine computes every fact and every legal option; the agent only chooses among those options and phrases the line. Every AI call is logged to `data/ai_calls.jsonl` with the provider: `kiro`, or `claude-fallback` when Kiro fails and a second assistant answers as a logged fallback. This is spec `daemon-kiro-agents`.
- **Steering** in `.kiro/steering/`: `product.md` (what DAEMON is, who it is for, the voice), `tech.md` (stack and files), `daemon.md` (game facts shared by both agents) and `build-with-kiro.md` (the rules for building).
- **Specs** in `.kiro/specs/`: `daemon-game` is the game's rules in EARS, each requirement mapped to the test or code line that proves it. `daemon-server`, `daemon-kiro-agents`, `daemon-page` and `daemon-docs` are the Dec 3 build tasks. `daemon-pages` (the static build, the line bank, the voice clips), `daemon-look` (the page's new look) and `daemon-docs-2` (these documents) are from Dec 4.
- **Kiro writes the code.** The `builder` agent (`.kiro/agents/builder.json`) makes every code change, from a spec task. `tools/kiro-task.sh <slug> "<task>"` runs one task headless with Kiro CLI and leaves evidence in `docs/kiro-log/<UTC>-<slug>/`: the prompt, Kiro's output with secrets redacted, and a summary of the files changed, the test result and the spec tasks ticked. The builder's hooks (`tools/hooks/guard.cjs`) block restarts of any service except the dev services tune-lab and violin-worker, board deploys and flashes, connections to the boards, and state-changing requests to the live hub's ports, and log every firing to `docs/kiro-log/hooks.jsonl`. A person and another AI coding assistant wrote the run prompts and reviewed screenshots; specs `daemon-pages` and `daemon-look` were first drafted on Dec 4 2026 by a person with another AI coding assistant, extended by Kiro during runs look-c, look-d and voices, and rewritten in full by Kiro (run specs-kiro) from the code as built. One small page fix (one line per camera sight line on the map, in `web/app.js`) was made by hand at the owner's order.

## Tests
```
npm test
```
This runs `node --test test/*.test.js`: 184 tests on Dec 4 2026. `test/mystery.test.js` checks the rules: the cameras, the mask, last words, the 3 questions, IT's lies, the tricks, the player's own camera, and a fairness check over 2000 random games (IT stays findable in more than 95% of them). `test/guard.test.js` checks the builder's hooks. The other files check the AI layer, the server, the page, the static build, the browser game host, the line bank, the voice clips and the page's look.

## History
DAEMON was built inside the Serenade for the Abandoned repo, https://github.com/quartz246/serenade-for-the-abandoned, in commits 22d49f8 to ed508c9 (Nov 30 to Dec 1 2026). It was split into this repo in commit 7910190 with its rules engine, tests, AI layer, server and page as they were, plus the Kiro build tools.

An earlier version of DAEMON had a different game: a Kiro ghost that moved between boards by writing spells, token by token, driven over ACP. Its agent, steering, fairness spec and hook are kept for reference, unchanged and not loaded, in `archive/daemon-ghost-kiro/`, with its README at `archive/README-daemon-ghost.md`.

## Fonts
The page loads IM Fell English, IM Fell English SC, Special Elite and VT323 from Google Fonts, with local fallbacks when that request fails.

## License
MIT. See `LICENSE`.
