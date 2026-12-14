#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { startMcpServer } from "./mcp.js";
import { packRepository } from "./packer.js";
import { buildReport, TOOL_VERSION } from "./telemetry.js";

function resolveDemoSrcDir(): string {
  const here = path.dirname(fileURLToPath(import.meta.url));
  // If running from dist/src/cli.js or dist/cli.js, find package src/
  const candidates = [
    path.resolve(here, "../../src"),
    path.resolve(here, "../src"),
    path.resolve(process.cwd(), "src"),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c) && fs.statSync(c).isDirectory()) {
      return c;
    }
  }
  return process.cwd();
}

function padRight(str: string, len: number): string {
  return str.length >= len ? str.slice(0, len) : str + " ".repeat(len - str.length);
}

function padLeft(str: string, len: number): string {
  return str.length >= len ? str.slice(0, len) : " ".repeat(len - str.length) + str;
}

function runDemo(jsonOutput: boolean): void {
  const t0 = performance.now();
  const srcDir = resolveDemoSrcDir();
  const result = packRepository(srcDir, { budget: 8000 });
  const durationMs = performance.now() - t0;

  // Estimate monthly API cost saved at 500 queries/day * 30 days @ $3.00 / 1M input tokens
  const monthlyQueries = 500 * 30;
  const monthlyCostSavedUsd = Number(
    ((result.savedTokens * monthlyQueries * 3.0) / 1_000_000).toFixed(2),
  );

  if (jsonOutput) {
    const report = buildReport(
      {
        files_scanned: result.filesScanned,
        raw_tokens: result.rawTokens,
        slim_tokens: result.slimTokens,
        saved_tokens: result.savedTokens,
        saved_percent: result.savedPercent,
        estimated_monthly_usd_saved: monthlyCostSavedUsd,
        files: result.files.map((f) => ({
          file: f.relativePath,
          raw_tokens: f.rawTokens,
          slim_tokens: f.slimTokens,
          saved_percent: f.savedPercent,
        })),
      },
      durationMs,
    );
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  console.log("\ncontext-slimmer Live Demo (AST-Aware Token Compression on src/)\n");
  const header =
    `${padRight("File", 22)} | ${padLeft("Raw Tok", 8)} | ${padLeft("Slim Tok", 8)} | ` +
    `${padLeft("Saved", 8)}`;
  console.log(header);
  console.log("-".repeat(header.length));
  for (const f of result.files) {
    console.log(
      `${padRight(f.relativePath, 22)} | ${padLeft(String(f.rawTokens), 8)} | ` +
        `${padLeft(String(f.slimTokens), 8)} | ${padLeft(`${f.savedPercent}%`, 8)}`,
    );
  }
  console.log("-".repeat(header.length));
  console.log(
    `${padRight("TOTAL", 22)} | ${padLeft(String(result.rawTokens), 8)} | ` +
      `${padLeft(String(result.slimTokens), 8)} | ${padLeft(`${result.savedPercent}%`, 8)}`,
  );
  console.log(
    `\nProcessed ${result.filesScanned} files in ${durationMs.toFixed(2)} ms | ` +
      `Est. Monthly API Cost Saved (500 req/day @ $3/1M): $${monthlyCostSavedUsd.toFixed(2)}/mo\n`,
  );
}

function runPack(args: string[]): void {
  const target = args.find((a) => !a.startsWith("-")) ?? ".";
  let budget = 4000;
  let includeDiff = false;
  let format: "md" | "json" = "md";

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--budget" && args[i + 1]) {
      budget = Number.parseInt(args[i + 1], 10);
      i++;
    } else if (args[i] === "--diff") {
      includeDiff = true;
    } else if (args[i] === "--format" && args[i + 1]) {
      format = args[i + 1] === "json" ? "json" : "md";
      i++;
    }
  }

  const t0 = performance.now();
  const result = packRepository(target, { budget, includeDiff });
  const durationMs = performance.now() - t0;

  if (format === "json") {
    console.log(
      JSON.stringify(
        buildReport(
          {
            files_scanned: result.filesScanned,
            files_included: result.filesIncluded,
            raw_tokens: result.rawTokens,
            slim_tokens: result.slimTokens,
            saved_tokens: result.savedTokens,
            saved_percent: result.savedPercent,
            markdown: result.markdown,
          },
          durationMs,
        ),
        null,
        2,
      ),
    );
    return;
  }

  console.log(
    `<!-- context-slimmer: ${result.filesIncluded}/${result.filesScanned} files, ` +
      `${result.slimTokens}/${result.rawTokens} tokens (${result.savedPercent}% saved) -->\n`,
  );
  console.log(result.markdown);
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  if (argv.includes("--version") || argv.includes("-v")) {
    console.log(`context-slimmer ${TOOL_VERSION}`);
    return;
  }

  const cmd = argv[0];
  if (!cmd || cmd === "--help" || cmd === "-h") {
    console.log(
      `context-slimmer ${TOOL_VERSION}\n\n` +
        "Usage:\n" +
        "  context-slimmer demo [--json]\n" +
        "  context-slimmer pack <path> [--budget 4000] [--diff] [--format md|json]\n" +
        "  context-slimmer mcp\n" +
        "  context-slimmer --version\n",
    );
    return;
  }

  if (cmd === "demo") {
    runDemo(argv.includes("--json"));
  } else if (cmd === "pack") {
    runPack(argv.slice(1));
  } else if (cmd === "mcp") {
    await startMcpServer();
  } else {
    console.error(`Unknown command: ${cmd}`);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
