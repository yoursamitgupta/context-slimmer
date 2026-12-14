import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { packRepository } from "../src/packer.js";
import { detectLanguage, estimateTokens, slimSource } from "../src/slimmer.js";

test("slimSource compresses TypeScript functions and classes while preserving signatures", () => {
  const tsCode = `
import fs from "node:fs";

export interface User {
  id: string;
  email: string;
}

/**
 * Compute user score.
 */
export function computeScore(user: User, multiplier: number): number {
  const base = user.id.length * 10;
  const bonus = user.email.includes("@") ? 5 : 0;
  return (base + bonus) * multiplier;
}
`;
  const slim = slimSource(tsCode, "score.ts");
  assert.match(slim, /import fs from "node:fs";/);
  assert.match(slim, /export interface User/);
  assert.match(slim, /Compute user score/);
  assert.match(slim, /export function computeScore\(user: User, multiplier: number\): number \{ \/\* \.\.\. \*\/ \}/);
  assert.ok(!slim.includes("const base ="));
});

test("slimSource compresses Python, Rust, Go, and Java", () => {
  const pyCode = `
import os

def process_order(order_id: int) -> bool:
    """Process an order."""
    x = order_id * 2
    return x > 0
`;
  const pySlim = slimSource(pyCode, "order.py");
  assert.match(pySlim, /import os/);
  assert.match(pySlim, /def process_order\(order_id: int\) -> bool:/);
  assert.match(pySlim, /Process an order/);
  assert.ok(!pySlim.includes("order_id * 2"));

  const rsCode = `
pub struct Config {
    pub port: u16,
}

pub fn start_server(cfg: Config) -> u16 {
    let p = cfg.port;
    p + 1
}
`;
  const rsSlim = slimSource(rsCode, "main.rs");
  assert.match(rsSlim, /pub struct Config/);
  assert.match(rsSlim, /pub fn start_server\(cfg: Config\) -> u16 \{ \/\* \.\.\. \*\/ \}/);
  assert.ok(!rsSlim.includes("let p ="));

  assert.equal(detectLanguage("main.go"), "go");
  assert.equal(detectLanguage("App.java"), "java");
  assert.ok(estimateTokens("abcd1234") === 2);
});

test("packRepository enforces token budget", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "slimmer-"));
  try {
    fs.writeFileSync(
      path.join(tmpDir, "a.ts"),
      "export function alpha(x: number): number {\n  return x + 1;\n}\n",
    );
    fs.writeFileSync(
      path.join(tmpDir, "b.ts"),
      "export function beta(y: number): number {\n  return y + 2;\n}\n",
    );
    const packed = packRepository(tmpDir, { budget: 20 });
    assert.equal(packed.filesScanned, 2);
    assert.equal(packed.filesIncluded, 1);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
