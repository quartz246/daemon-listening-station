# Design Document: daemon-pages

## Overview

The static page reuses the live game's page and rules engine as they are, and replaces only the server. `deploy/pages/local.js` (the browser host) is a port of `handle`, `night` and `end` in `server/mystery-server.js` and of the no-model paths of `server/mystery-ai.js`. It speaks the server's messages through an object shaped like a `WebSocket`, so `web/app.js` needs one change: which transport to open. Lines come from a bank that the game's Kiro agents wrote ahead of time, voices from clips rendered ahead of time with `server/tts.js`. The engine decides every fact; the bank only gives the words around them.

Design choices:
- **Same messages, one switch in the page.** A second code path in `app.js` would drift from the live game. The host imitates the transport instead, and `app.js` picks it in one statement.
- **Engine copied byte for byte.** The rules are frozen (`product.md`); the build checks the copy instead of trusting it.
- **Lines and clips made offline.** A static host cannot call Kiro or OpenAI. The bank maker calls the same agents with the same CLI call as the live game, and the voice maker imports the live game's voice code, so the two ways to play stay in step.

## Architecture

```mermaid
flowchart LR
  subgraph build [npm run pages:build]
    PB[tools/pages-build.mjs]
  end
  subgraph offline [made ahead of time]
    ML[tools/make-lines.mjs] -->|kiro-cli chat --agent daemon-board / daemon-it| LJ[(deploy/pages/lines.json)]
    MV[tools/make-voices.mjs] -->|synth from server/tts.js| VO[(deploy/pages/voices/*.mp3 + voices.json)]
    LJ --> MV
  end
  WEB[web/] --> PB
  ENG[server/mystery.js] --> PB
  DP[deploy/pages/local.js, boot.js, _headers] --> PB
  LJ --> PB
  VO --> PB
  PB --> DIST[(dist/)]
  subgraph browser [dist/ in the browser]
    IDX[index.html] --> BOOT[boot.js]
    BOOT -->|import| LOC[local.js]
    LOC -->|import| MJ[mystery.js]
    LOC -->|fetch| LJ2[lines.json, voices.json]
    BOOT -->|then appends| APP[app.js]
    APP -->|"window.DaemonLocal()"| LOC
    APP -->|fetch voices/id.mp3| CL[clips]
  end
```

| File | Role |
|---|---|
| `deploy/pages/local.js` | The browser host: `createLocal()`, the transport, IT with no model, lines from the bank, saving, voice ids. In a browser it fetches `lines.json` and `voices.json` and sets `window.DaemonLocal`. |
| `deploy/pages/boot.js` | `import './local.js'`, then appends `<script src="app.js">`, so `app.js` runs after `window.DaemonLocal` exists. |
| `deploy/pages/_headers` | `cache-control: no-cache` for `/*`. |
| `deploy/pages/lines.json` | The line bank (committed). |
| `deploy/pages/voices.json`, `deploy/pages/voices/` | The voice list and its 690 clips (committed). |
| `tools/pages-build.mjs` | The build. Options `--out` (default `dist`), `--lines`, `--voices`, `--web` (for its test). |
| `tools/make-lines.mjs` | The bank maker. Exports `badLine`, `checkBank`, `WANT`. |
| `tools/make-voices.mjs` | The voice maker. Exports `loadHost`, `plan`, `run`, `writeList`, `AuthError`. |
| `server/tts.js` | Exports `VOICES`, `voiceId`, `instructionsFor`, `synth`, used by the live game and the voice maker. |
| `web/app.js` | `connect()` picks the transport; `mindBadge` shows nothing for `kiro-bank`; `playVoice` and `nextVoice` play arrays and pick the clip URL. |
| `package.json`, `.gitignore` | Script `pages:build`; `dist/` ignored. |

## Components and Interfaces

### The transport (`createLocal` in `local.js`)

`createLocal({ storage, lines, voices, delay = 1, rng = Math.random })` returns `DaemonLocal`, a function that opens a socket. The socket has the parts of `WebSocket` that `app.js` uses: `readyState` (0, then 1 when open, 3 when closed), `send(text)`, `close()`, `onopen`, `onmessage`, `onclose`, `onerror`. On a later tick (`setTimeout 0`) it sets `readyState` to 1, calls `onopen` and sends `hello`, so `app.js` has had time to set its handlers. Every outgoing message is delivered as `{ data: <JSON string> }` on a later tick, in order. Incoming messages are chained on one promise, so they are handled one at a time; `ping` is answered with `pong` at once and `clientlog` is dropped. `DaemonLocal.peek(gid)` returns the hidden game for tests.

In `app.js` the choice is one statement, so `test/page.test.js` still finds the WebSocket expression:

```js
const ws = window.DaemonLocal ? window.DaemonLocal() : new WebSocket((location.protocol === 'https:' ? 'wss' : 'ws') + '://' + location.host + '/ws');
```

### The host's game loop

- `start`: a new 8-character game id from `rng`, a new `Mystery({ rng })`, `started`, then the night.
- `night`: send `night`, wait 3.5 s × `delay`, take IT's plan, `runNight`, build the morning (last words, taunt, voice keys), send `morning` and `state`, and `end` if the game is over.
- `ask`: wait 1.2 s × `delay`, forge IT's recording if the witness is IT, `g.ask`, phrase the line, send `answer` and `state`.
- `watch`, `accuse`: the engine's `setWatch` and `accuse`; an engine error becomes an `error` message.
- `sleep`: at dusk (a reload during the night) run that night again; in the morning `endMorning`, save, then the night.
- `resume`: load the saved game and send `resumed`, or `resume-failed`.

### IT with no model

- `killerPlan`: the options of `planOptions()`, de-duplicated by `victim:blind:puppet`, first six kept; the first one with an hour from `HOURS`, `why: "the engine's best-ranked plan"` and a taunt. If there is no option or `validPlan` refuses it, `fallbackPlan()`.
- `killerLie`: from `lieOptions(hour, night)`, the first "awake" option with no `exposedBy`, else the first option. This is the server's default when the model gives no answer.

### Phrasing (`speak`, `lastWordsLine`, `itFinal`)

- `factsLine(note)` is the offline fallback of `server/mystery-ai.js`, word for word. Its awake form is `awakeHead(hour) + ' ' + parts.join('; ')`, with `awakeHead(h)` = "I was AWAKE at H a.m. My camera saw:" and `machinePart(target, v)` = "Ruby's machine: Ruby's light ON" (or "light OFF", "X's light BLINKING on and off", "already gone", "TWO colours at once, X and Y").
- Awake: a lead-in that passes `leadinOk`, a space, `factsLine`. Asleep or static: a bank sentence containing `{hour}`, filled in. Lines are cut to 300 characters, last words to 160, IT's final words to 200.
- `pick(key, list)` draws at random and, when the list has more than one line, never returns the index used last for that key (`<mind>:awake`, `<mind>:asleep`, `<victim>:last:<cleared>`, `it:won`, and so on).
- `PERSONAS` is a copy of `server/mystery-ai.js`'s, sent in `hello`; a test keeps them equal.

### Saving

After each handled message the host writes `{ g, lastMorning, answers }` to `storage` under `daemon-local-<gid>`, where `g` is the game without `rng` and with `alive` as an array. A finished game is removed. `load` accepts ids of 6 to 12 characters `[a-z0-9]` and rebuilds with `Object.assign(new Mystery({ killer, rng }), saved.g, { alive: new Set(saved.g.alive), rng })`, as the server's `load` does.

### Voice ids in the host

`voiceId(who, text, dying)` hashes `who|dying|text` with `crypto.subtle` SHA-256 and keeps 24 hex digits, the same id as `server/tts.js` in Node. `clips(parts)` turns `[who, text, dying]` parts into ids and keeps only those in the voice list. The narrator's lines are `narratorNight(n)` = "Night N." and `narratorErased(m, hour)` = "<Name> was erased at H in the morning.". The host tracks which taunts came from the bank, so a built-in taunt never gets a voice.

### The page's audio (`app.js`)

`playVoice(id, opts)` returns at once with no id or no audio context. It pushes each id of an array to the queue with `gap: 60` on all but the last. `nextVoice` fetches `voices/<id>.mp3` when `window.DaemonLocal` exists, else `/tts/<id>`, decodes and caches it, plays it (IT through a ring modulator), and waits `gap`, else 500 ms after IT or 350 ms after anyone else. A failed fetch or decode moves on after 100 ms.

### The build (`pages-build.mjs`)

1. Refuse a non-empty out folder unless it holds `index.html`, `mystery.js`, `local.js` and `boot.js` (an earlier build); then empty it.
2. Copy `web/` (no dotfiles), `server/mystery.js` (and compare the bytes), `local.js`, `boot.js`, `_headers`, the bank if present (else one warning).
3. If `voices.json` exists: check it is a list of 24-hex ids, copy each listed clip (fail on a missing one), copy the list.
4. Rewrite the out `index.html`: the script tag, and the text of `<p class="fine">` and `<footer class="minds-foot">` (the bank or no-bank wording of Requirement 5).
5. Check every local `src`/`href` of the out `index.html`, plus `app.js` and `mystery.js`, exists.
6. Scan every text file for a calendar date or a machine path (the repo root, the home folder, `/home/`, `/Users/`, `C:\`).
7. Print the file list with sizes.

### The bank maker (`make-lines.mjs`)

`kiro(agent, prompt)` spawns `kiro-cli chat --no-interactive --agent <agent> --trust-tools=` (plus `--model` when `KIRO_MODEL` is set), kills it after 180 s, strips ANSI codes and parses the JSON between the first `{` and the last `}`. `batch()` calls, keeps what `badLine` passes, and calls once more if short. Jobs run 4 at a time. The bank is checked again with `checkBank` before it is written.

### The voice maker (`make-voices.mjs`)

`loadHost()` copies `local.js` and `server/mystery.js` into a temporary folder, imports the host from there, and removes the folder. `plan(lines, L)` lists the clips of criterion 7.3 with the host's own text functions and filters. `run({ clips, synth, dir, limit, log, concurrency = 6, retries = 3, pause = 3000 })` renders the missing clips; a 401 or 403 sets a stop flag and the run throws `AuthError` once the workers finish. `writeList` writes the sorted ids whose file exists.

## Data Models

### `lines.json`

```json
{ "taunts": ["…"],
  "itFinal": { "won": ["…"], "lost": ["…"] },
  "lastWords": { "<victim 1-7>": { "<cleared 1-7>": ["…"] } },
  "minds": { "<mind 1-7>": { "awake": ["…"], "asleep": ["… {hour} …"], "static": ["… {hour} …"] } } }
```

Any other key is an error for `--check`. The committed bank holds 220 lines: 30 taunts, 8 "won" and 8 "lost" lines, 95 last words, and 79 mind lines (4 lead-ins, 3 asleep and 3 static per mind; Amber has 7, 6 and 6 after her retry).

### `voices.json`

A JSON array of clip ids, sorted, each `/^[0-9a-f]{24}$/`, one per file in `voices/`. The committed list has 690 ids and `voices/` has 690 files.

### Saved game (`sessionStorage`)

Key `daemon-local-<gid>`, value `{ "g": { …Mystery fields without rng, "alive": [ … ] }, "lastMorning": { …the last morning message }, "answers": [ …answer messages ] }`.

### Messages

From the host (as from the server):

| Type | Fields |
|---|---|
| `hello` | `minds`, `sees`, `hours`, `rules`, `unlock`, `personas`, `voices` (boolean) |
| `started` | `gid` |
| `night` | `night` |
| `morning` | the engine's news from `runNight()`, `lastWordsLine`, `taunt`; optional `narratorVoice`, `lastWordsVoice`, `itVoice` (arrays of ids) |
| `state` | the engine's `publicState()` |
| `answer` | the engine's note from `ask()` (`witness`, `night`, `hour`, `me`, `saw`, `blinded`, …), `line`; optional `provider: "kiro-bank"`, `voice` (array of ids) |
| `accused` | `mind` and the engine's result of `accuse()` |
| `end` | `result`, the engine's `reveal()`, `itWords`; optional `itVoice` |
| `error` | `text` |
| `resumed` | `gid`, `morning`, `answers`, and `publicState()` |
| `resume-failed`, `pong` | none |

From the page: `start`, `ask` (`witness`, `night`, optional `hour`), `watch` (`mind`), `accuse` (`mind`), `sleep`, `resume` (`gid`), `ping`, `clientlog` (ignored).

### Call logs

- `docs/evidence/lines-calls.jsonl`: `{ agent, asked, ms, ok, kept, dropped }`. The committed log has 10 calls.
- `docs/evidence/voices-calls.jsonl`: `{ who, characters, ms, bytes }`, plus `error` on a failed call. The committed log has 690 rows and no `error`.

## Error Handling

| Case | Behaviour |
|---|---|
| A handled message throws in the host | `error` "Something broke in the wire. Try again."; the game is still saved. |
| The engine refuses `ask`, `watch` or `accuse` | `error` with the engine's text. |
| `lines.json` missing or a line unusable | The offline fallback text, no `provider`, no voice. |
| `voices.json` missing, not a list, or no `crypto.subtle` | `hello.voices` is false and no message has a voice key. |
| A clip id not in the list | Left out of the array; an empty array is left out. |
| A clip fails to load in the page | Skipped; the queue goes on. |
| `sessionStorage` missing or full | Saving is skipped silently; the game plays on, but a reload cannot resume it. |
| A bad or unknown `resume` id | `resume-failed`. |
| Build: engine copy differs, a loaded file missing, a date or path in the output, a bad voice list or a missing clip, an out folder that is not ours | Exit 1 with a one-line reason. |
| Build: no line bank | One warning, then the no-bank wording. |
| Bank maker: no reply, a timeout or bad JSON | Logged with `ok: false`; the batch is short, so it is called once more. |
| Voice maker: 401 or 403 | Stop sending, print the reason, write the list, exit 1. |
| Voice maker: other failures | 3 retries with pauses of 3, 6 and 9 s; then counted as failed, the run goes on, and the exit code is 1. |

## Testing Strategy

All tests run in `node --test test/*.test.js` with no network: no Kiro call, no OpenAI call, no server.

| Test file | Proves |
|---|---|
| `test/pages.test.js` | 1.1 to 1.8, 5.1 to 5.3, 8.8, and the WebSocket and `/tts/` checks of 9.1. It also checks 8.7 (`playVoice` returns with no id) and the clip URL of 8.5 in the built `app.js`. |
| `test/local-game.test.js` | 2.1 (only `lines.json` and `voices.json` fetched, no WebSocket), 2.2, 2.6, 3.1, 3.3, 3.4, 4.1 to 4.5, 8.1 (no voices), and 9.2 over 200 games. Seeds are fixed (`mulberry`), so a failure can be replayed. |
| `test/voices.test.js` | 7.1 (the id of `register()`), 7.3, 7.4, 7.5, 7.6, 7.8, 7.9, 8.1, 8.2, 4.6 (no "written by Kiro" badge, the other badges kept), and the key rules of 7.7 by reading the source. |
| `test/make-lines.test.js` | 6.1, 6.3, 6.4, 6.5, 6.6 (merge), 6.7, with a stand-in `kiro-cli`. |
| `test/page.test.js` (spec daemon-page) | The WebSocket expression of 2.3 is still there. |

Not checked by a test: 2.4's later tick only indirectly (the tests set handlers after opening); 2.5 (the error text); 2.7 (dusk on reload); the timings of 2.8; 3.2's fallback path (the 200 games accept it but need not hit it); 4.8; 6.6's exit on an unknown name; 7.10; 8.3 for last words and IT's final words; the pauses and skips of 8.4 and 8.6, which need a browser's audio. The real Kiro calls and OpenAI calls were run once, outside the tests; their logs are in `docs/evidence/`.
