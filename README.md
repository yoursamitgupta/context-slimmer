# context-slimmer

**AST-Aware Repository & Prompt Token Compressor for Cursor, Claude Code, and Local LLMs.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node >=20](https://img.shields.io/badge/node-%3E%3D20-green.svg)](package.json)

Stop burning 80% of your context window pasting function bodies an LLM didn't need just to understand your architecture.

## The Problem

When you ask Cursor, Claude Code, or a local Ollama model to refactor a module or review a diff, it needs to know your imports, types, interfaces, class/function signatures, and what actually changed in `git diff`. It rarely needs 4,000 tokens of boilerplate loop bodies from six untouched files.

Stuffing raw source files into prompts wastes API spend, triggers context truncation, and dilutes reasoning quality—especially on smaller local models.

`context-slimmer` deterministically compresses local repositories into high-signal **Skeleton Maps** using the TypeScript Compiler AST (`ts.createSourceFile`) and structural parsers for Python, Rust, Go, and Java—keeping signatures, types, docstrings, and optional `git diff` hunks while stripping implementation noise. Zero LLM calls, zero network egress.

## Benchmarks

Measured locally with `node dist/benchmarks/bench_slimmer.js` (20 iterations, Node v26.5.1):

| Target | Files | Raw Tokens | Slim Tokens | Saved (%) | Median Time (ms) |
| :--- | ---: | ---: | ---: | ---: | ---: |
| `context-slimmer/src` | 6 | 5342 | 1075 | 79.9% | 1.64 |

## 60-Second Quickstart

### 1. Run the Built-In Demo

```bash
npx context-slimmer demo
```

Compresses `src/` and prints a per-file before/after token table, total percentage saved, and elapsed milliseconds.

### 2. Pack Any Repo Within a Token Budget

```bash
npx context-slimmer pack ./src --budget 4000 --diff
```

Options:
- `--budget <tokens>` — Deterministic `ceil(chars / 4)` token budget (default: `4000`).
- `--diff` — Include current `git diff` hunks alongside the Skeleton Map.
- `--format md|json` — Output raw Markdown or a structured JSON telemetry report.

### 3. Wire It Up as a `stdio` MCP Server (Cursor / Claude Code)

Add `context-slimmer` to your MCP config so your coding agent can pull compressed context on demand:

```json
{
  "mcpServers": {
    "context-slimmer": {
      "command": "npx",
      "args": ["-y", "context-slimmer", "mcp"]
    }
  }
}
```

Exposed MCP tools:
- `get_slim_context(path, budget?, include_diff?)`
- `get_diff_context(path, base_ref?, budget?)`

## How It Works

1. **Repo Walker:** Scans the target path while automatically skipping noise directories (`node_modules`, `.git`, `dist`).
2. **Deterministic Skeletonizers (`slimmer.ts`):** Uses the TypeScript Compiler API for TS/JS, an indentation parser for Python, and a brace-aware structural parser for Rust, Go, and Java.
3. **Token Budget Packer (`packer.ts`):** Enforces `--budget` deterministically and optionally appends `git diff` hunks for active changes.

## CLI Reference

```text
context-slimmer demo [--json]
context-slimmer pack <path> [--budget 4000] [--diff] [--format md|json]
context-slimmer mcp
context-slimmer --version
```

## Governance & Documentation

- [ARCHITECTURE.md](ARCHITECTURE.md) — Mermaid data flow & deterministic vs. probabilistic boundaries
- [SECURITY.md](SECURITY.md) — Security policy & Zero-Egress guarantee
- [CONTRIBUTING.md](CONTRIBUTING.md) — How to contribute
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) — Community standards
- [docs/LAUNCH_BLOG_DRAFT.md](docs/LAUNCH_BLOG_DRAFT.md) — Background & launch notes
- [LICENSE](LICENSE) — MIT License
