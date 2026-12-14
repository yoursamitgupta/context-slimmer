# context-slimmer

**AST-Aware Repository & Prompt Token Compressor for Cursor, Claude Code, and Local LLMs.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node >=20](https://img.shields.io/badge/node-%3E%3D20-green.svg)](package.json)

`context-slimmer` compresses repositories into high-signal **Skeleton Maps**—preserving imports, types, interfaces, docstrings, class/function signatures, and git-diff hunks while stripping verbose implementation bodies.

## 60-Second Quickstart

```bash
npx context-slimmer demo
```

Pack any repo within a token budget:

```bash
npx context-slimmer pack ./src --budget 4000 --diff
```

## MCP Server (Cursor / Claude Code)

Add `context-slimmer` as a `stdio` MCP server:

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

## Benchmarks

Measured locally with `node dist/benchmarks/bench_slimmer.js` (20 iterations, Node v26.5.1):

| Target | Files | Raw Tokens | Slim Tokens | Saved (%) | Median Time (ms) |
| :--- | ---: | ---: | ---: | ---: | ---: |
| `context-slimmer/src` | 6 | 5342 | 1075 | 79.9% | 1.64 |

## Governance & Security

- [Security Policy & Zero-Egress Guarantee](SECURITY.md)
- [Architecture Diagram](ARCHITECTURE.md)
- [Launch Blog Draft](docs/LAUNCH_BLOG_DRAFT.md)
- [MIT License](LICENSE)
