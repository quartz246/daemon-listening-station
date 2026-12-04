# Requirements: daemon-kiro-agents

Kiro agents power every AI decision in DAEMON. Claude is only a logged fallback.

- R1. The system shall provide a Kiro custom agent `daemon-it` (.kiro/agents/daemon-it.json) that plays IT: it plans each night, forges its recording, and speaks its final words.
- R2. The system shall provide a Kiro custom agent `daemon-board` (.kiro/agents/daemon-board.json) that is one board's mind: it answers the detective and says last words; it is also IT's public voice when IT answers as a normal board.
- R3. Both agents shall have no tools (`tools: []`, `allowedTools: []`, no MCP servers) and shall pass `kiro-cli agent validate --path`.
- R4. The agents' prompts shall carry the persona and voice rules; shared game facts (rules summary, hours, door eye, who sees whom) shall live in .kiro/steering/daemon.md, listed under each agent's `resources`.
- R5. When an exported function in server/mystery-ai.js needs the model, it shall run `<KIRO_BIN> chat --no-interactive --agent <name> --trust-tools= [--model <KIRO_MODEL>] "<prompt>"` from the repo root (KIRO_BIN default `kiro-cli`; KIRO_MODEL optional).
- R6. If Kiro exits non-zero, fails to start, prints nothing, or times out, then mystery-ai.js shall call Claude (`<CLAUDE_BIN> -p`, CLAUDE_BIN default `claude`) with the same agent prompt, steering facts and prompt, and write a warning to stderr.
- R7. When an AI call finishes, mystery-ai.js shall append one JSON line `{at, fn, agent, provider, ms, ok}` to data/ai_calls.jsonl (override: AI_LOG), with provider `kiro` or `claude-fallback`.
- R8. mystery-ai.js shall parse the Kiro reply the same way as the Claude reply (JSON between the outer braces, or one cleaned line), after removing terminal colour codes and Kiro's `> ` reply marker.
- R9. While MYSTERY_AI=test, mystery-ai.js shall spawn nothing, log nothing, and return the same offline results as before; every exported function keeps its signature.
- R10. test/mystery-ai.test.js shall use a fake KIRO_BIN that checks `--agent daemon-it` or `daemon-board` and prints canned JSON, and shall test that killerPlan and speak use Kiro, log provider `kiro`, and fall back to a fake CLAUDE_BIN when the fake Kiro exits 1.
