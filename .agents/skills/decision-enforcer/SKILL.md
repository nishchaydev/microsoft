---
name: decision-enforcer
description: Automatically audit code changes or pull requests to ensure they do not violate any organizational decisions stored in the ShadowMap database.
when_to_use: |
  Use when reviewing code changes, auditing PRs, or running CI/CD compliance checks.
  Particularly useful when the user says "audit this code", "check for decision compliance", or "run the enforcer".
---

# Decision Enforcer

The `decision-enforcer` skill bridges the gap between organizational decisions (made in meetings and stored via ShadowMap) and actual codebase execution. It prevents developers from pushing code that violates previous architectural or security decisions.

## Protocol

1. **Invoke the script**: Run the `enforce.py` script against the target file or directory.
   ```bash
   python .agents/skills/decision-enforcer/scripts/enforce.py <path-to-file>
   ```
2. **Review output**: If the script exits with `1`, the code violates a decision. Do NOT allow the PR/commit to proceed.
3. **Notify User**: Inform the user *which* decision was violated and provide the context retrieved by the script.

## Customization
If `ANTHROPIC_API_KEY` is not present, the script will fall back to a mock/regex check. For the most powerful semantic analysis, ensure the API key is present in `backend/.env.local`.
