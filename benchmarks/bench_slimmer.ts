import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { packRepository } from "../src/packer.js";
import { buildReport } from "../src/telemetry.js";

function main(): void {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const srcDir = path.resolve(here, "../../src");
  const iterations = 20;
  const times: number[] = [];
  let lastResult = packRepository(srcDir, { budget: 8000 });

  for (let i = 0; i < iterations; i++) {
    const t0 = performance.now();
    lastResult = packRepository(srcDir, { budget: 8000 });
    times.push(performance.now() - t0);
  }

  times.sort((a, b) => a - b);
  const medianMs = times[Math.floor(times.length / 2)];

  const md = [
    "| Target | Files | Raw Tokens | Slim Tokens | Saved (%) | Median Time (ms) |",
    "| :--- | ---: | ---: | ---: | ---: | ---: |",
    `| \`context-slimmer/src\` | ${lastResult.filesScanned} | ${lastResult.rawTokens} | ` +
      `${lastResult.slimTokens} | ${lastResult.savedPercent}% | ${medianMs.toFixed(2)} |`,
  ].join("\n");

  console.log(md);

  const outPath = path.resolve(here, "../../benchmarks/results.json");
  fs.writeFileSync(
    outPath,
    JSON.stringify(
      buildReport(
        {
          files_scanned: lastResult.filesScanned,
          raw_tokens: lastResult.rawTokens,
          slim_tokens: lastResult.slimTokens,
          saved_percent: lastResult.savedPercent,
          median_ms: Number(medianMs.toFixed(3)),
        },
        medianMs,
      ),
      null,
      2,
    ),
  );
}

main();
