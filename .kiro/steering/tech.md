---
inclusion: always
---
# DAEMON — tech

## Stack
- Node 22, ES modules (`"type": "module"`). One dependency: `ws` (WebSockets). Tests use the built-in `node:test`.
- No build step. The page is plain HTML, CSS and JS served as files.

## Files
- `server/mystery.js`: the rules engine. Pure and deterministic given `rng`; no clock, no I/O. Frozen rules.
- `server/mystery-ai.js`: the AI layer. IT's plan and forged recordings, every mind's spoken line, last words, IT's final line.
- `server/mystery-server.js`: HTTP (static files from `web/`) and the game WebSocket at `/ws`, on 127.0.0.1, default port 8290 (spec daemon-server). Saves live games under `data/live_games/`, logs under `data/`.
- `server/tts.js`: voices for the lines (OpenAI TTS from `OPENAI_API_KEY`, or local Piper if installed; `TTS=off` disables).
- `web/index.html`, `web/app.js`, `web/style.css`, `web/fonts/`: the page.
- `test/mystery.test.js`: rules and fairness tests. `test/guard.test.js`: the builder hook.
- `tools/kiro-task.sh`: runs one Kiro build task headless and writes evidence to `docs/kiro-log/<UTC>-<slug>/`. `tools/hooks/guard.cjs`: the builder agent's hooks.
- `archive/`: the earlier Kiro-over-ACP ghost. Reference only; not loaded.
- `data/`: runtime state and logs. Git-ignored; never edit it or print it.

## Kiro
- Agents live in `.kiro/agents/`. `builder.json` writes the code. `daemon-it.json` (IT) and `daemon-board.json` (an innocent board's mind) power the game's AI; they have no tools and share the game facts in `.kiro/steering/daemon.md` (spec daemon-kiro-agents).
- Specs live in `.kiro/specs/<name>/` (requirements in EARS, design, tasks). Steering lives in `.kiro/steering/`.

## Environment
- `MYSTERY_AI=test`: offline. No model is called; IT plays the engine's best option and every mind speaks its plain facts. Use it for tests and for playing without Kiro.
- `PORT` (default 8290), `MAX_GAMES` (default 4).
- Never start anything on ports 8190, 8193, 8195, 8302 or 8303: the live Serenade hub uses them.

## Checks
- `npm test` runs `node --test test/*.test.js`.
