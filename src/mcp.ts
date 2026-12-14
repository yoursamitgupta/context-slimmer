import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { getGitDiff, packRepository } from "./packer.js";
import { TOOL_VERSION } from "./telemetry.js";

export function createMcpServer(): McpServer {
  const server = new McpServer({
    name: "context-slimmer",
    version: TOOL_VERSION,
  });

  server.tool(
    "get_slim_context",
    "Compress a repository or directory into an AST-aware Skeleton Map within a token budget.",
    {
      path: z.string().default(".").describe("Directory or file path to compress."),
      budget: z.number().int().positive().default(4000).describe("Max token budget."),
      include_diff: z.boolean().default(false).describe("Include current git diff hunks."),
    },
    async ({ path: targetPath, budget, include_diff }) => {
      const result = packRepository(targetPath, { budget, includeDiff: include_diff });
      const header =
        `# context-slimmer (${result.filesIncluded}/${result.filesScanned} files, ` +
        `${result.slimTokens} slim tokens vs ${result.rawTokens} raw tokens, ` +
        `${result.savedPercent}% saved)\n\n`;
      return {
        content: [{ type: "text", text: header + result.markdown }],
      };
    },
  );

  server.tool(
    "get_diff_context",
    "Return current git diff hunks paired with AST-compressed context.",
    {
      path: z.string().default(".").describe("Repository path."),
      base_ref: z.string().default("HEAD").describe("Git ref to diff against."),
      budget: z.number().int().positive().default(3000).describe("Max token budget."),
    },
    async ({ path: targetPath, base_ref, budget }) => {
      const diff = getGitDiff(targetPath, base_ref);
      const packed = packRepository(targetPath, { budget });
      const text =
        `## Git Diff (${base_ref})\n\`\`\`diff\n${diff || "(no changes)"}\n\`\`\`\n\n` +
        `## AST Skeleton Context (${packed.slimTokens} tokens, ${packed.savedPercent}% saved)\n\n` +
        packed.markdown;
      return {
        content: [{ type: "text", text }],
      };
    },
  );

  return server;
}

export async function startMcpServer(): Promise<void> {
  const server = createMcpServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}
