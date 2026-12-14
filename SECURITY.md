# Security Policy & Zero-Egress Guarantee

## Zero-Egress Guarantee

`context-slimmer` runs **100% locally** on your machine:

- **No Telemetry or Cloud Calls:** `context-slimmer` never uploads source code, prompts, or AST skeletons to any external server.
- **Local `stdio` MCP Transport:** When running `context-slimmer mcp`, communication occurs strictly over local `stdin`/`stdout` with your IDE (Cursor, Claude Code, VS Code).
- **Safe Git Invocation:** `--diff` and `get_diff_context` invoke `git` via `execFileSync` with explicit argument arrays (no shell interpolation).

## Threat Model

| Threat Vector | Mitigation |
| :--- | :--- |
| Command injection via file paths or `base_ref` | `execFileSync("git", ["diff", baseRef])` avoids shell parsing completely. |
| Secrets accidentally packed from `.env` or `.git` | Hidden directories (`.git`, `.venv`) and non-code files are skipped by default. |
| Unbounded memory/token output | `--budget` caps included skeleton tokens deterministically. |

## Reporting a Vulnerability

Please email security reports privately to **32707843+yoursamitgupta@users.noreply.github.com** with reproduction details and `context-slimmer --version`.
