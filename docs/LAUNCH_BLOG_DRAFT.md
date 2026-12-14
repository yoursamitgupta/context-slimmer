# Cut Your Cursor & Claude Code Token Usage by ~80% Using AST Skeleton Maps

## The Real Production Bottleneck

Whether you are coding in Cursor, Claude Code, or running local `qwen2.5-coder:7b` / `gemma` models on an 8–16 GB laptop, pasting raw repository files wastes most of your context window on function bodies, boilerplate, and unrelated helpers.

## Why Existing Approaches Fail

1. **Naive file truncation:** Cutting files at line 200 drops the bottom half of your module exports and types.
2. **Summarization via another LLM:** Calling an LLM to summarize code before calling an LLM adds latency and cost.

## The Deterministic Architecture: `context-slimmer`

`context-slimmer` is an MIT-licensed TypeScript CLI and `stdio` MCP server that compresses repositories deterministically in milliseconds:

- **TypeScript / JavaScript:** Uses the real TypeScript Compiler AST (`ts.createSourceFile`) to keep imports, interfaces, types, classes, JSDoc comments, and function signatures while replacing bodies with `{ /* ... */ }`.
- **Python / Rust / Go / Java:** Structural parsers preserve decorators, class headers, docstrings, and function signatures.
- **Native MCP Server (`context-slimmer mcp`):** Exposes `get_slim_context` and `get_diff_context` directly to Cursor and Claude Code.

## 60-Second Copy-Paste Quickstart

```bash
npx context-slimmer demo
```

It runs on its own `src/` directory and prints a live before/after token savings table and estimated monthly API cost saved.
