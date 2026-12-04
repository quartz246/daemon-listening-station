# daemon-server: tasks

- [x] 1. Remove the heart-server/kit-server imports, their http hooks, attachHeart/attachKit and the /heart/ws upgrade from server/mystery-server.js (R1, R2, R12)
- [x] 2. Set the default PORT to 8290, keep the 127.0.0.1 bind and update the header comment (R3, R4)
- [x] 3. Serve web/ at / with the traversal check kept (R5, R6, R7)
- [x] 4. Add sendMedia (Content-Length plus byte ranges) and use it for static files and /tts/<id> (R6, R8, R9, R10)
- [x] 5. Add test/server.test.js: random free port above 20000, MYSTERY_AI=test, GET / title, /ws hello, then stop (R11, R13, R14)
- [x] 6. Run node --test test/*.test.js
