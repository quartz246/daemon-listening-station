# Daemon pages — design

## Files
- `deploy/pages/local.js` (new, ES module): the browser game host. Imports `./mystery.js`. Exports `createLocal({ storage, lines })` for the test, and when `window` exists sets `window.DaemonLocal = () => socket`.
- `deploy/pages/boot.js` (new, ES module): `import './local.js'`, then appends `<script src="app.js">` so `app.js` always runs after `window.DaemonLocal` is set.
- `deploy/pages/_headers` (new): `cache-control: no-cache` for `/*`.
- `deploy/pages/lines.json` (made by `tools/make-lines.mjs`; committed).
- `tools/pages-build.mjs` (new): copies `web/` to the out folder, copies `server/mystery.js` unchanged, copies the four files above, and rewrites only the out folder's `index.html`: the `<script src="app.js…">` tag becomes `<script type="module" src="boot.js"></script>`, and the fine print and footer get the static wording (requirement 15). `--out <dir>` (default `dist`). Prints the file list. `web/index.html` itself is not changed, so `test/page.test.js` keeps passing.
- `tools/make-lines.mjs` (new): the bank maker.
- `web/app.js`: `connect()` picks the transport (requirement 7); `mindBadge` knows `kiro-bank`; `playVoice` already ignores a missing id.
- `package.json`: script `pages:build`. `.gitignore`: `dist/`.

## The transport
`window.DaemonLocal()` returns an object with the parts of `WebSocket` that `app.js` uses: `readyState` (1 once open), `send(text)`, `onopen`, `onmessage`, `onclose`. It calls `onopen` and delivers `hello` on a later tick (`setTimeout 0`), so `app.js` has set its handlers. Every message out is delivered as `{ data: JSON string }` on a later tick, in order.

In `app.js` keep the websocket expression in one statement so the existing page test still finds it:
`const ws = window.DaemonLocal ? window.DaemonLocal() : new WebSocket((location.protocol === 'https:' ? 'wss' : 'ws') + '://' + location.host + '/ws');`

## The host's logic
A port of the `handle`, `night` and `end` functions of `server/mystery-server.js`, one session, no logs, no files. Pacing: the server takes seconds per night because Kiro is thinking; the browser host waits about 3.5 s between `night` and `morning` and about 1.2 s before an `answer`, so the night screen and the "loading video" state are seen. The test passes `{ delay: 0 }`.

Saving: after each handled message write `{ g (without rng; alive as an array), lastMorning, answers }` to `storage` under `daemon-local-<gid>`; `resume` rebuilds with `Object.assign(new Mystery({ killer }), saved, { alive: new Set(...) })`, as the server's `load` does.

## The lines
`lines.json`:
```
{ "taunts": ["…"],
  "itFinal": { "won": ["…"], "lost": ["…"] },
  "lastWords": { "<victim>": { "<cleared>": ["…"] } },
  "minds": { "<m>": { "awake": ["…"], "asleep": ["…"], "static": ["…"] } } }
```
- awake line = lead-in + " " + the engine's fact sentence, written in the first person exactly like the fallback in `speak()`: "At H a.m. my camera saw: X's machine: light ON; Y's machine: light OFF".
- asleep and static lines are whole sentences from the bank with `{hour}` filled in by the host; they state only "asleep, light off, camera shut, saw nothing" or "only static in my camera".
- A picked line is random among the mind's variants; the same variant is not used twice in a row for a mind.
- IT questioned in public speaks through the mind it wears, so it uses that mind's lead-ins, as on the server.

## The bank maker's prompts
One `daemon-board` call per mind: "You are <name>. Write, as JSON only: 4 short lead-ins you say before reading out what your camera saw (no facts, no names, no colours, no hours, under 12 words each); 3 one-sentence ways to say you were asleep at {hour} a.m., light off, camera shut, saw nothing; 3 one-sentence ways to say your camera's video is only static with something moving in it at {hour} a.m.; and for each of these minds, 2 last words (under 10 simple words) that clearly say it was NOT that mind: <the other six names>." One `daemon-it` call for 30 taunts, one for 8 final lines each for won and lost. Calls run 4 at a time. `--only <mind|it>` reruns one batch and merges it.
