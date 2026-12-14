import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { detectLanguage, estimateTokens, slimSource } from "./slimmer.js";

const IGNORED_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  ".venv",
  "venv",
  "__pycache__",
  "target",
  "coverage",
  ".next",
]);

const SUPPORTED_EXTS = new Set([
  ".ts",
  ".tsx",
  ".mts",
  ".js",
  ".jsx",
  ".mjs",
  ".py",
  ".rs",
  ".go",
  ".java",
]);

export interface FileSlimResult {
  relativePath: string;
  language: string;
  rawTokens: number;
  slimTokens: number;
  savedTokens: number;
  savedPercent: number;
  slimmedContent: string;
  includedInBudget: boolean;
}

export interface PackResult {
  rootPath: string;
  budget: number;
  filesScanned: number;
  filesIncluded: number;
  rawTokens: number;
  slimTokens: number;
  savedTokens: number;
  savedPercent: number;
  files: FileSlimResult[];
  markdown: string;
  gitDiff: string;
}

function collectFiles(rootDir: string): string[] {
  const stat = fs.statSync(rootDir);
  if (stat.isFile()) {
    return [rootDir];
  }

  const collected: string[] = [];
  const stack: string[] = [rootDir];

  while (stack.length > 0) {
    const current = stack.pop()!;
    const entries = fs.readdirSync(current, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (!IGNORED_DIRS.has(entry.name) && !entry.name.startsWith(".")) {
          stack.push(path.join(current, entry.name));
        }
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (SUPPORTED_EXTS.has(ext)) {
          collected.push(path.join(current, entry.name));
        }
      }
    }
  }

  return collected.sort();
}

export function getGitDiff(targetPath: string, baseRef?: string): string {
  try {
    const args = baseRef ? ["diff", baseRef] : ["diff", "HEAD"];
    return execFileSync("git", args, {
      cwd: fs.statSync(targetPath).isDirectory() ? targetPath : path.dirname(targetPath),
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "ignore"],
      maxBuffer: 2 * 1024 * 1024,
    }).trim();
  } catch {
    return "";
  }
}

export function packRepository(
  targetPath: string,
  options: { budget?: number; includeDiff?: boolean; baseRef?: string } = {},
): PackResult {
  const absRoot = path.resolve(targetPath);
  const budget = options.budget ?? 4000;
  const files = collectFiles(absRoot);

  const fileResults: FileSlimResult[] = [];
  let totalRaw = 0;
  let totalSlim = 0;
  let usedBudget = 0;
  let filesIncluded = 0;

  const mdSections: string[] = [];

  for (const absFile of files) {
    const rawText = fs.readFileSync(absFile, "utf-8");
    const relPath =
      absRoot === absFile ? path.basename(absFile) : path.relative(absRoot, absFile);
    const slimText = slimSource(rawText, absFile);

    const rawTokens = estimateTokens(rawText);
    const slimTokens = estimateTokens(slimText);
    const savedTokens = Math.max(0, rawTokens - slimTokens);
    const savedPercent = rawTokens > 0 ? Number(((savedTokens / rawTokens) * 100).toFixed(1)) : 0;

    totalRaw += rawTokens;
    totalSlim += slimTokens;

    const included = usedBudget + slimTokens <= budget || filesIncluded === 0;
    if (included) {
      usedBudget += slimTokens;
      filesIncluded++;
      const lang = detectLanguage(absFile);
      mdSections.push(`### \`${relPath}\` (${slimTokens} tok)\n\`\`\`${lang}\n${slimText}\n\`\`\``);
    }

    fileResults.push({
      relativePath: relPath,
      language: detectLanguage(absFile),
      rawTokens,
      slimTokens,
      savedTokens,
      savedPercent,
      slimmedContent: slimText,
      includedInBudget: included,
    });
  }

  let gitDiff = "";
  if (options.includeDiff) {
    gitDiff = getGitDiff(absRoot, options.baseRef);
    if (gitDiff) {
      mdSections.push(`### Git Diff\n\`\`\`diff\n${gitDiff.slice(0, 4000)}\n\`\`\``);
    }
  }

  const savedTokens = Math.max(0, totalRaw - totalSlim);
  const savedPercent = totalRaw > 0 ? Number(((savedTokens / totalRaw) * 100).toFixed(1)) : 0;

  return {
    rootPath: absRoot,
    budget,
    filesScanned: files.length,
    filesIncluded,
    rawTokens: totalRaw,
    slimTokens: totalSlim,
    savedTokens,
    savedPercent,
    files: fileResults,
    markdown: mdSections.join("\n\n"),
    gitDiff,
  };
}
