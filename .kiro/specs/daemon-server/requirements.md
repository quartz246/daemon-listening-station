# daemon-server: requirements

Make `server/mystery-server.js` run on its own in this repo, without the Serenade hub modules.

- R1. The server shall start without importing `./heart-server.js`, `./kit-server.js` or any other module that is not in this repo.
- R2. The server shall not handle `/heart/ws` or any other Serenade-only route.
- R3. When PORT is not set, the server shall listen on port 8290.
- R4. The server shall bind to 127.0.0.1 only.
- R5. When a client requests a path ending in `/`, the server shall serve `index.html` from that directory of `web/`.
- R6. When a client requests a file under `web/` (for example `app.js`, `style.css`, `fonts/*.woff2`), the server shall serve it with its content type and Content-Length.
- R7. If a requested path resolves outside `web/`, then the server shall not serve it (403).
- R8. When a client requests audio or video with a valid `Range: bytes=` header, the server shall answer 206 with Content-Range, Content-Length and only the requested bytes.
- R9. If a byte range is not satisfiable, then the server shall answer 416 with `Content-Range: bytes */<size>`.
- R10. When the server serves audio from `/tts/<id>`, it shall send Content-Length and honour byte ranges the same way as R8 and R9.
- R11. When a client opens a WebSocket on `/ws`, the server shall accept it and send a `hello` message.
- R12. If a WebSocket upgrade targets any other path, then the server shall close the socket.
- R13. The server shall keep its game logs and saved games under `data/` and keep using `server/tts.js` for voices.
- R14. `test/server.test.js` shall start the server on a random free port above 20000 with `MYSTERY_AI=test`, check that `GET /` returns 200 with the DAEMON title and that `/ws` accepts a connection, then stop the server.
