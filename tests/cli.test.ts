import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CLI_PATH = path.resolve(HERE, "../src/cli.js");

test("CLI --version and demo --json emit valid v1 report", () => {
  const ver = execFileSync(process.execPath, [CLI_PATH, "--version"], { encoding: "utf-8" }).trim();
  assert.match(ver, /^context-slimmer 0\.1\.0$/);

  const demoOut = execFileSync(process.execPath, [CLI_PATH, "demo", "--json"], {
    encoding: "utf-8",
  });
  const report = JSON.parse(demoOut);
  assert.equal(report.schema_version, "1.0");
  assert.equal(report.tool, "context-slimmer");
  assert.equal(report.status, "ok");
  assert.ok(report.metrics.saved_percent > 50);
});

test("CLI pack --format json compresses target directory", () => {
  const srcDir = path.resolve(HERE, "../../src");
  const out = execFileSync(
    process.execPath,
    [CLI_PATH, "pack", srcDir, "--budget", "4000", "--format", "json"],
    { encoding: "utf-8" },
  );
  const report = JSON.parse(out);
  assert.equal(report.schema_version, "1.0");
  assert.ok(report.metrics.files_included >= 1);
  assert.ok(report.metrics.slim_tokens < report.metrics.raw_tokens);
});
