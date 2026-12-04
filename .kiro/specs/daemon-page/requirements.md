# Daemon page — requirements (EARS)
The page in web/ (index.html, app.js, style.css) moved from a sub-folder and is now served at / by server/mystery-server.js.

1. WHEN index.html is served at /, THE SYSTEM SHALL load style.css and app.js with paths that resolve to files in web/.
2. THE SYSTEM SHALL NOT reference "/archive/", "/mystery/" or "../" in web/index.html, web/app.js or web/style.css.
3. THE SYSTEM SHALL open the game websocket at /ws on location.host (wss on https, ws on http).
4. WHERE the page references a font file, THE SYSTEM SHALL use a path that exists under web/fonts/.
5. WHEN an answer message carries provider "kiro", THE SYSTEM SHALL show a small, quiet "Kiro" badge on that board's answer.
6. WHEN an answer message carries provider "claude-fallback", THE SYSTEM SHALL show a small, quiet badge on that board's answer that names the fallback.
7. IF an answer message has no provider field (or an unknown value), THEN THE SYSTEM SHALL show no badge.
8. THE SYSTEM SHALL show the footer line "IT and every board's mind are Kiro agents (daemon-it, daemon-board)."
9. THE SYSTEM SHALL have static tests in test/page.test.js for requirements 1 and 3.
