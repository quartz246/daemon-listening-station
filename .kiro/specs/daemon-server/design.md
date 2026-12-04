# daemon-server: design

## Server (`server/mystery-server.js`)
- Drop the `attachHeart` / `attachKit` imports, their `http()` hooks in the request handler, and the `/heart/ws` branch of the upgrade handler. The upgrade handler routes `/ws` to the game's WebSocketServer and destroys every other socket.
- `WEB` points at `web/` (it pointed at `web/mystery/`, a Serenade layout). The traversal check stays: the normalized path must start with `WEB`, else 403.
- `PORT` defaults to 8290; `listen(PORT, '127.0.0.1')` stays.
- One helper, `sendMedia(req, res, body, ct, cache)`, sends a buffer with Content-Length and `Accept-Ranges: bytes`. For audio/video it honours `Range: bytes=a-b`, `a-` and `-n` (206 or 416). Static files and `/tts/<id>` both use it, so TTS audio gets the same Content-Length and range handling.
- Unchanged: `/status`, sessions and saved games in `data/live_games`, logs in `data/mystery_games.jsonl` and `data/mystery_events.jsonl`, `tts.js`, and every game message.

## Test (`test/server.test.js`)
- Pick a random port in 20001..59999 and check that it is free by binding a probe on 127.0.0.1. Spawn `node server/mystery-server.js` with `PORT`, `MYSTERY_AI=test`, `TTS=off` and no `OPENAI_API_KEY`. Wait for the "DAEMON mystery on" log line. If the child exits first (port lost in a race), retry with a new port.
- Checks: `GET /` returns 200, text/html, and a `<title>` containing DAEMON. `GET /style.css` returns 200 with a Content-Length that matches the body. A traversal attempt does not return the file. `/ws` opens and the first message has type `hello`. A WebSocket on `/heart/ws` is refused.
- Teardown: close the socket and SIGTERM the child.
