# daemon-game — requirements (EARS)
The game as it exists in commit 126139f, written down after the fact. The rules live in `server/mystery.js` (frozen: do not change its rules).
Each line ends with its proof. `test:N` is the test that starts at line N of `test/mystery.test.js`; `code:N` is line N of `server/mystery.js`. "No test" means only the code line backs it.

## Minds, machines, eyes
- G1. THE SYSTEM SHALL have 7 minds (Ruby, Amber, Sunny, Moss, Mint, Sky, Plum), each with its own colour and its own machine. Proof: code:9-14, code:32. No test of the names or colours.
- G2. WHEN a game starts, THE SYSTEM SHALL pick one of the 7 minds at random to be IT. Proof: code:33. No test of the random pick; tests pass `killer` in.
- G3. WHILE the game is not over, THE SYSTEM SHALL keep IT's identity out of every public message. Proof: `publicState()` code:251-257 and `morningNews()` code:117-120 carry no killer field; the server sends `reveal()` only in its `end()` step. No test.
- G4. THE SYSTEM SHALL give each machine one eye that watches exactly 2 other machines, and SHALL have every machine watched by exactly 2 eyes. Proof: code:17-18; test:10.
- G5. THE SYSTEM SHALL lay the eyes out as a dead-end aisle (1→2,4; 2→1,3; 3→4,6; 4→3,5; 5→6,7; 6→5,7; 7→1,2). Proof: code:15-17. The test name at test:10 says "not a ring" but asserts only G4.

## Nights and hours
- G6. THE SYSTEM SHALL split each night into 6 hours, 1 a.m. to 6 a.m. Proof: code:19; plans with another hour are rejected at code:61.
- G7. WHEN dusk ends, THE SYSTEM SHALL run one night with IT's plan: a victim, an hour, a mask and (once unlocked) a static target and a puppet flag. Proof: code:57-58, code:67-106.
- G8. THE SYSTEM SHALL accept a plan only IF the victim is a living mind other than IT, the hour is one of the 6, and the mask is a living mind other than IT and other than the victim. Proof: code:59-65; test:24.
- G9. IF IT's plan is invalid, THEN THE SYSTEM SHALL run a fallback plan in its place and mark it `fallback`. Proof: code:69, code:108-115; test:24.
- G10. WHEN IT erases a victim at hour h, THE SYSTEM SHALL show IT's own light dark at h and steady at every other hour. Proof: code:88; test:14.
- G11. WHEN IT erases a victim at hour h, THE SYSTEM SHALL show the victim's light at h as two colours, the victim's and the MASK's, never IT's own colour. Proof: code:90; test:14.
- G12. WHEN the victim has been erased, THE SYSTEM SHALL show its light dark for the rest of the night and its eye SHALL record nothing from the kill hour on. Proof: code:89, code:171; test:14 (line 21).
- G13. WHILE a night runs, THE SYSTEM SHALL give every living innocent one nap hour, chosen at random, in which its light is dark and its eye records nothing. Proof: code:21 (`napHours: 1`), code:78-82, code:91, code:170. No direct test; the fairness test (test:61) runs with naps on.
- G14. WHEN a night ends, THE SYSTEM SHALL remove the victim from the living and open the morning with 3 questions. Proof: code:100-103.
- G15. IF 2 or fewer minds are alive after a night, THEN THE SYSTEM SHALL end the game as lost. Proof: code:21 (`loseAtAlive: 2`), code:104; test:51.

## Last words
- G16. WHEN a victim is erased, THE SYSTEM SHALL have it name, as last words, one living innocent other than itself, and never IT. Proof: code:94-96; test:43 (200 games).
- G17. WHEN last words name a mind, THE SYSTEM SHALL count that mind as cleared. Proof: code:126.

## The morning: 3 questions
- G18. WHILE it is morning, THE SYSTEM SHALL let the detective pull at most 3 recordings, each "what did eye X see at hour H of night N". Proof: code:21 (`questionsPerMorning: 3`), code:203-207; test:32.
- G19. IF the detective asks a 4th question, or asks a dead mind, or asks a bad hour or night, THEN THE SYSTEM SHALL refuse with an error and not spend a question. Proof: code:204-206; test:32 (line 40).
- G20. WHEN the detective pulls an innocent's recording, THE SYSTEM SHALL return the true lights of its 2 targets at that hour, or nothing if it was asleep, already erased or filled with static. Proof: code:166-180, code:209; test:32 (line 36).
- G21. WHEN the detective pulls IT's recording, THE SYSTEM SHALL let IT claim "asleep" or "awake" and forge what it saw, and SHALL count it as a lie. Proof: code:213-217; test:32 (line 37).
- G22. THE SYSTEM SHALL limit IT's forgery to its own 2 targets and SHALL strip IT's own colour and unknown minds from it. Proof: code:224-233; test:32 (line 38), test:96.
- G23. THE SYSTEM SHALL list, for each forgery IT may tell, the eyes whose true recording would expose it; a claim of "awake" SHALL be exposed exactly by the eyes that recorded IT's machine dark. Proof: code:183-200; test:84 (300 games).

## Masks, static, bulbs, puppet, door eye (IT's tricks)
- G24. THE SYSTEM SHALL teach the tricks one at a time: night 1 has none; static from night 2; bad bulbs and the puppet light from night 3; and the morning news SHALL name each trick that starts that night. Proof: code:24-25, code:50-54, code:119; test:140.
- G25. WHERE static is unlocked, WHEN IT fills one eye with static, THE SYSTEM SHALL make that eye record only static at the kill hour and SHALL name that eye in the morning news. Proof: code:63, code:172, code:212, code:119; test:74.
- G26. THE SYSTEM SHALL NOT let IT put static on its own eye or the victim's eye. Proof: code:63; test:74 (line 81).
- G27. WHERE bad bulbs are unlocked, THE SYSTEM SHALL make one random innocent's light flicker all night. Proof: code:74-77, code:91; test:115.
- G28. WHERE the puppet is unlocked, WHEN IT uses it, THE SYSTEM SHALL make IT's light flicker at the kill hour instead of going dark, once per game. Proof: code:21 (`puppetsPerGame: 1`), code:64, code:72, code:88; test:115.
- G29. THE SYSTEM SHALL clear a mind only by a steady glow, never by a flicker. Proof: code:22-23, code:26, code:127-128, code:248; test:115 (line 125), test:128 (line 134).
- G30. WHEN the detective aims the door eye at a living machine, THE SYSTEM SHALL record that machine at the next kill hour and report it in the morning news; WHERE static is unlocked, IT MAY fill the door eye with static instead. Proof: code:27, code:44-47, code:98; test:128.
- G31. THE SYSTEM SHALL count a mask colour seen in a recording as cleared, because IT never wears its own colour. Proof: code:129.

## IT's choices
- G32. WHEN IT plans a night, THE SYSTEM SHALL rank IT's legal options by how well they hide it, and the AI layer SHALL choose among the top options only. Proof: code:134-163; `killerPlan()` in `server/mystery-ai.js` takes the top 6 and re-checks `validPlan()`. No test of the AI layer in 126139f.
- G33. WHILE the game can still go on, THE SYSTEM's best-ranked plan SHALL NOT leave IT as the only public suspect. Proof: code:153; test:103 (300 games).
- G34. THE SYSTEM SHALL keep IT findable: with the full truth, by the last morning IT SHALL be the only living mind not cleared by last words and dark at every kill hour, in more than 95% of games. Proof: test:61 (2000 games).
- G35. THE engine SHALL be deterministic given its `rng` and SHALL read no clock. Proof: code:7, code:30; every test seeds `rng` or `killer`.

## Accusing
- G36. WHILE it is morning, THE SYSTEM SHALL let the detective accuse one living mind. Proof: code:238.
- G37. WHEN the detective accuses IT, THE SYSTEM SHALL end the game as won. Proof: code:239; test:51.
- G38. WHEN the detective accuses an innocent, THE SYSTEM SHALL erase that innocent, and IF 2 or fewer minds remain, THEN end the game as lost. Proof: code:240-242; test:51.

## The suspects board (page)
- G39. WHILE a game runs, THE page SHALL show a suspects board: one row per mind not killed by IT, one column per death, and in each cell what the pulled recordings say about that mind at that kill hour (light ON, light OFF, last words, costume, blinking, fake). Proof: `statusAt()` and `renderBook()` in `web/app.js`. No test.
- G40. THE page SHALL let the detective tick "not IT" on a living mind and untick it, and the helper line SHALL say when only one suspect is left. Proof: `renderBook()` and `renderCoach()` in `web/app.js`. No test.
- G41. WHEN two recordings disagree about a mind's light, or a mind claims "awake" while another eye shows its light off, THE page SHALL mark that cell as a fake. Proof: `statusAt()` in `web/app.js` (kind `clash`). No test.

## The reveal
- G42. WHEN the game ends, THE SYSTEM SHALL reveal IT, every night's plan (victim, hour, mask, static, puppet, IT's reasoning), every nap, every bad bulb and the number of forged recordings. Proof: code:259-261; `end()` in `server/mystery-server.js`. No test.
- G43. WHEN the game ends, THE page SHALL show who IT was, IT's last line, and an hour-by-hour grid of every machine's true light for each night. Proof: `end()` in `web/app.js`. No test.
