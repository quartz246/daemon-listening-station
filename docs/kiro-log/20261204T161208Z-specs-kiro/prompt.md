Documents only (the spec files and two lines of KIRO.md / README.md). No code, test or page changes.

The owner's words: "needs include kiro task md and requirements md etc built by kiro". The repo goes public today for the Kiroween judges, who open .kiro/specs/ first. Two specs, daemon-pages and daemon-look, began as drafts written by a person with another AI coding assistant, and you (Kiro) added to them run by run. Rewrite both as proper Kiro specs, yours from top to bottom, written from what the code does now.

For each of .kiro/specs/daemon-pages/ and .kiro/specs/daemon-look/:
1. requirements.md in Kiro's spec format: a short Introduction; a Glossary if terms need it; then numbered Requirements, each with a User Story ("As a …, I want …, so that …") and numbered Acceptance Criteria in EARS (WHEN / WHILE / IF … THEN / WHERE … THE SYSTEM SHALL …). Group today's flat list into fewer, well-named requirements. Keep every behaviour that is built and tested; drop or mark as "not built" anything the code does not do. Read the code and tests to check each criterion (deploy/pages/local.js, tools/pages-build.mjs, tools/make-lines.mjs, tools/make-voices.mjs, web/app.js, web/style.css, web/index.html, test/*.test.js). At the end of the file add a table "Old number → new number" so the R-numbers quoted in test comments and in docs/kiro-log prompts can still be traced.
2. design.md in Kiro's format: Overview, Architecture (files and how they talk; a small mermaid diagram where it helps), Components and Interfaces, Data Models (lines.json, voices.json, the messages), Error Handling, Testing Strategy (which test file proves which requirement), and for daemon-look the visual system (palette variables as they are in web/style.css now, boardArt, the layouts at 1440×900, 1280×720, 390×844).
3. tasks.md in Kiro's format: a numbered checklist of implementation tasks with sub-bullets, each ending with "_Requirements: x.y_". Every task that is built stays ticked [x], with the Kiro run that built it named from docs/kiro-log (pages-1, look-a, look-b, voices, look-c, look-d). Anything not built is left unticked.
4. At the top of each requirements.md, one honest line of history: "First drafted on Dec 4 2026 by a person with another AI coding assistant; extended by Kiro during runs look-c, look-d and voices; rewritten in full by Kiro (run specs-kiro) from the code as built."

Then:
- KIRO.md and README.md: where they say who wrote these specs, make them say the same thing as line 4 (one sentence each; keep their measured / inferred / not checked labels), and update the requirements and tasks counts in KIRO.md's specs table by counting the new files.
- Do not touch the other specs' content, docs/DEVPOST_PASTE_FINAL.md, or docs/DEVPOST_PASTE.md.
- Run `node --test test/*.test.js` at the end (some tests read the spec files or docs: fix the documents, never the tests).
End with a short report that labels each claim measured, inferred or not checked, with the new counts.
