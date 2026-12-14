# Architecture — `context-slimmer`

## Overview

`context-slimmer` compresses source repositories into AST/structural **Skeleton Maps**—retaining imports, types, interfaces, docstrings, and function signatures while stripping verbose implementation bodies—for both CLI workflows and `stdio` MCP clients.

## System Flow

```mermaid
flowchart LR
    Repo["Local Repo / src/"] --> Walker["File Collector (skips node_modules, .git, dist)"]
    Walker --> TS["TS/JS Compiler AST (ts.createSourceFile)"]
    Walker --> PY["Python Indentation Parser"]
    Walker --> Brace["Rust / Go / Java Brace Parser"]
    TS & PY & Brace --> Packer["Token Budget Packer (--budget)"]
    Git["git diff"] --> Packer
    Packer --> CLI["CLI (demo / pack)"]
    Packer --> MCP["MCP stdio Server (get_slim_context / get_diff_context)"]
```

## Deterministic vs. Probabilistic Boundaries

| Component | Boundary | Rationale |
| :--- | :--- | :--- |
| **AST & Structural Skeletonization** (`slimmer.ts`) | **100% Deterministic** | Uses the TypeScript Compiler API and deterministic structural parsers—zero LLM calls required to compress context. |
| **Token Estimation & Budget Packing** (`packer.ts`) | **100% Deterministic** | Predictable `ceil(chars / 4)` token budget enforcement. |
| **Downstream Reasoning** (Cursor / Claude / Ollama) | **Probabilistic** | Receives 55–80% smaller, high-signal context maps. |

## Latency Budget

- **Typical `src/` Compression (5–30 files):** `< 50 ms` end-to-end.
