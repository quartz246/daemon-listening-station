---
inclusion: always
---
# DAEMON — product

## What it is
DAEMON is a detective game for Kiroween 2026. Seven minds live in seven old Intel Galileo boards (discontinued 2017) in a dark warehouse aisle. One of them is no longer itself: IT wears that mind. Each night IT leaves its own machine, slips into another wearing a stolen colour, and erases that mind. Each morning the player, the detective, pulls 3 camera recordings, reads the lights, and accuses when sure. IT lies when questioned. The player wins by naming IT; IT wins when only 2 minds remain.

The rules are in `server/mystery.js` and written down in `.kiro/specs/daemon-game/`. They are fixed: change the rules only with the owner's approval.

## Who it is for
- Players from about 8 years old up, alone or with family, in a browser. Every line a child reads or hears must be easy: short sentences, everyday words ("light on", "light off", "blinking", "camera", "sleeping").
- Kiroween judges, who should be able to see that Kiro powers every AI decision (owner's rule): IT is the Kiro agent daemon-it, each innocent board's mind is daemon-board.

## Voice
- Lovecraftian: IT is ancient and patient, older than the universe's first light; to it, minds are weather. Dread comes from static, hum, wrong colours, a light that should be on and is not.
- Never gory: no blood, no bodies, no wounds, no swearing. Minds are "erased", not killed on screen.
- The minds are quiet, a little afraid, and not sure they are real. Each has one persona (`PERSONAS` in `server/mystery-ai.js`).
- IT taunts in at most 12 simple words, and never names a mind or states a fact about the night.

## Honesty
- Facts never come from the model. The engine decides what is true; the AI only chooses among the engine's options and phrases lines.
- Never fake hardware. The game's boards are simulated unless a real board is wired in, and the page says so.
