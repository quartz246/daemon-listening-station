# Design: daemon-kiro-agents

## Files
- .kiro/steering/daemon.md: the world and rules (7 minds, layout, who sees whom, hours, naps, bulbs, door eye, tricks unlock, child-safe voice). Static text that matches server/mystery.js; a test checks the SEES layout.
- .kiro/agents/daemon-it.json: IT's persona (ancient, patient, a hacker; picks among engine options; JSON only when asked).
- .kiro/agents/daemon-board.json: the seven personas, the "mind in a machine" voice, "state exactly the given facts".
  Each call's prompt names which mind is speaking. Both agents: `tools: []`, `allowedTools: []`, `mcpServers: {}`,
  `includeMcpJson: false`, `resources: ["file://.kiro/steering/daemon.md"]`.
- server/mystery-ai.js: `ask(fn, agent, prompt, timeoutMs)` replaces `claude(system, prompt)`.
  1. Kiro: spawn KIRO_BIN with cwd = repo root (local agents are found there), stdin ignored, SIGKILL on timeout.
     Output: strip ANSI codes and the leading `> `. Fails on exit != 0, spawn error, empty output, timeout.
  2. On failure: Claude, spawned as before but from CLAUDE_BIN, system prompt = agent prompt + steering file
     (read from disk at call time, so the two providers see the same text). A spawn error resolves null.
  3. One log line per call to AI_LOG (default data/ai_calls.jsonl). Log write errors are ignored.
  PERSONAS stays exported (the web page shows it); a test checks every persona is in daemon-board's prompt.
  The per-call prompt keeps the facts that change each call (living minds, options, the speaking mind, the facts to state).

## Agent per function
| function | agent |
|---|---|
| killerPlan, killerLie, itFinal | daemon-it |
| speak (any witness, IT included), lastWordsLine | daemon-board |

## Trade-offs
- Prompt as an argv entry (spawn, no shell): no quoting risk; prompts are a few KB, far below ARG_MAX.
- Kiro then Claude can double the worst-case wait; the timeouts per function stay as they were.
