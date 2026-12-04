# daemon-game — design
How the existing game (commit 126139f) is built. Written after the fact; it describes, it does not change.

## Layers
- `server/mystery.js` is the rules engine: one `Mystery` object per game, pure and deterministic given `rng` (G35). It holds the hidden truth (`nights[]`: plan, naps, lights, last words, bulbs, door eye) and the public record (`notes[]`). It knows nothing about the AI, the network or the page.
- `server/mystery-ai.js` is the AI layer. Facts never come from the model: the engine lists IT's options and what each risks (`planOptions()`, `lieOptions()`); the model picks one and phrases every spoken line in character. In 126139f it calls `claude -p`; spec daemon-kiro-agents moves it to the Kiro agents daemon-it and daemon-board. `MYSTERY_AI=test` skips the model and uses the engine's own choices and fixed lines.
- `server/mystery-server.js` is the HTTP and WebSocket server: one game per player (up to `MAX_GAMES`), games saved under `data/live_games/` so a reload resumes, and every event logged to `data/mystery_events.jsonl` with the hidden truth for debugging.
- `web/` is the page: the security room (map of the 7 machines, video deck, suspects board, helper line) and the end screen with the reveal.

## A game, step by step
1. `start`: the server makes a `Mystery`; the engine picks IT (G2).
2. Dusk: the AI layer asks IT for a plan from the ranked options (G32, G33); `runNight()` validates it or falls back (G8, G9), picks the naps and bad bulbs, draws every machine's light for each hour (G10-G13, G27, G28), picks the last words (G16) and reads the door eye (G30).
3. Morning: the server sends the news (victim, hour, last words, static target, door eye, new tricks; G24, G25) and a public state with no killer in it (G3).
4. The detective spends up to 3 questions (G18). For an innocent the engine returns the truth (G20); for IT the AI layer picks a forgery from `lieOptions()` and the engine cleans it (G21-G23). Each answer is spoken by that mind's voice.
5. The detective may aim the door eye (G30), accuse (G36-G38), or sleep, which starts the next dusk.
6. The game ends on a right accusation (won) or at 2 minds left (lost) (G15, G38). The server sends `reveal()` and IT's last line (G42); the page draws the hour-by-hour truth (G43).

## Light encoding (code:22-23)
- `[]` dark; `[m]` m glowing steady (m is home); `[m, mask]` the victim plus IT's mask at the kill hour; `[-m]` m's light flickering (bad bulb or puppet). Only a steady glow clears a mind (G29).

## Tuning (code:21)
- `RULES = { questionsPerMorning: 3, napHours: 1, loseAtAlive: 2, blindPerNight: 1, puppetsPerGame: 1, badBulbs: 1, doorEye: true }` and `UNLOCK = { blind: 2, badBulbs: 3, puppet: 3 }` (code:25).
- code:20 credits `tools/fair_sim.mjs` for the tuning; that file is not in this repo. `tools/mystery_sim.py` is an older sim with a different eye layout and a darkness meter, so it does not check the current rules.

## Where the suspects board gets its facts
- The engine's `publicCleared()` and `publicSuspects()` (code:124-132) compute what any detective could conclude from public facts. IT reads these when it plans (it is a hacker).
- The page computes its own board from the same public facts (`statusAt()` in `web/app.js`), and the detective's "not IT" ticks are kept on the page only.
