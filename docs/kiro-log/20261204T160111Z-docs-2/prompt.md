Documents only: no code, test, page or rule changes. Another Kiro run (look-d) is editing web/ and test/look.test.js now; do not touch those. Add a short spec .kiro/specs/daemon-docs-2/ (requirements, design, tasks) for this work first, then do it and tick it.

Bring the repo's documents up to date with what was built today, and write the final Devpost text. Everything you state must come from a file in this repo or a command you run now; label nothing as true that you did not read. Sources: docs/kiro-log/*/summary.md and prompt.md (14 runs; the six of Dec 4 from 15:00 UTC are pages-1, look-a, look-b, voices, look-c, look-d), .kiro/specs/ (daemon-pages, daemon-look are new), docs/evidence/lines-calls.jsonl and voices-calls.jsonl, deploy/pages/lines.json, deploy/pages/voices.json, tools/make-lines.mjs, tools/make-voices.mjs, tools/pages-build.mjs, deploy/pages/local.js, git log, and `node --test test/*.test.js` run at the end for the test count.

What is new and must be in the documents:
- A public demo: https://daemon-game.pages.dev/ . It is a static build (`npm run pages:build`): the same rules engine server/mystery.js runs in the browser, unchanged; no server, no login. On that page the minds' lines come from a bank written ahead of time by the game's own Kiro agents (daemon-it, daemon-board) and IT plays the engine's best-ranked plan; the voices are clips made ahead of time with the same text-to-speech voices as the live game. Played from the repo (`npm start`), the Kiro agents run live. Say this difference plainly wherever the demo is mentioned.
- The page was rebuilt by Kiro from spec daemon-look: boards drawn as circuit boards, a wide shot of the aisle, a four-line how to play, phone layout.
- How the work was done today: a person and another AI coding assistant wrote the specs and reviewed screenshots; Kiro CLI's builder agent wrote the code in headless runs, each leaving its prompt, output, changed files and test result in docs/kiro-log/. One small page fix (one line per camera sight line on the map, web/app.js) was made by hand at the owner's order: say so.

Wording rules (owner): never write "Claude Code" or "Claude" as the author of anything: write "another AI coding assistant". Technical names that are literally in the code stay (the provider value `claude-fallback`, the fallback binary) but describe it as "a second assistant as a logged fallback". Plain words, short sentences, no slogans, no superlatives. No "door" in how-to-play text (the door was removed from the game's look; the player still has "your own camera").

Files to write:
1. README.md: add the public demo and the static build (how to build it, what differs from the live game), the new four-line how to play, voices, the new specs; fix anything now false (test count, how to play list, "by the door").
2. KIRO.md: add today's runs to "Who did what" and to the specs table (requirements and tasks counts for daemon-pages and daemon-look counted from the files), the line bank (calls, lines kept, from lines-calls.jsonl) and the voices; keep its measured / inferred / not checked labels. Apply the wording rules to the existing text too.
3. docs/SUBMISSION.md: same updates; demo URL filled in; testing instructions start with the public demo (a 2-minute path that matches the page as it is now: Play, the wide shot, tap a machine, Watch, tick "not IT", Sleep, "I know who IT is!"), then the repo path for live Kiro.
4. docs/DEVPOST_PASTE_FINAL.md (new): the text to paste into Devpost, each under its own heading, each in a fenced block ready to copy:
   - Project name; Pitch / tagline (plain, at most 60 characters, not a slogan: for example "A detective game where one machine is a Kiro agent that lies" must be cut to fit; give the character count);
   - About the project (Devpost's headings: Inspiration, What it does, How we built it, Challenges we ran into, Accomplishments that we're proud of, What we learned, What's next), 500 to 800 words, give the word count;
   - Built with (tags, at most 25);
   - Testing instructions;
   - Kiro write-up (how Kiro was used: specs, steering, custom agents, hooks, headless CLI runs, the agents inside the game; with numbers and file paths; say that MCP and Crew are not used in this repo);
   - Pre-existing work and third-party disclosure (the game was first written Nov 30 – Dec 1 2026 inside the repository of our other entry, Serenade for the Abandoned, and split out on Dec 3; third-party: the ws package, the fonts the page loads, OpenAI text-to-speech for the voices: check each against the repo before writing it);
   - Category (Frankenstein, with the reason already in docs/SUBMISSION.md);
   - Links: demo https://daemon-game.pages.dev/ ; GitHub repo: write exactly "not decided"; video: write exactly "not decided";
   - Images: leave a heading "Images" with the line "added by a person after screenshots".
   Do not edit docs/DEVPOST_PASTE.md (another session's notes).

Run `node --test test/*.test.js` last and use its numbers. End with a short report that labels each claim measured, inferred or not checked.
