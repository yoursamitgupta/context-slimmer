import path from "node:path";
import ts from "typescript";

export type SupportedLang = "typescript" | "javascript" | "python" | "rust" | "go" | "java" | "other";

const EXT_TO_LANG: Record<string, SupportedLang> = {
  ".ts": "typescript",
  ".tsx": "typescript",
  ".mts": "typescript",
  ".cts": "typescript",
  ".js": "javascript",
  ".jsx": "javascript",
  ".mjs": "javascript",
  ".cjs": "javascript",
  ".py": "python",
  ".rs": "rust",
  ".go": "go",
  ".java": "java",
};

export function detectLanguage(filePath: string): SupportedLang {
  const ext = path.extname(filePath).toLowerCase();
  return EXT_TO_LANG[ext] ?? "other";
}

export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.ceil(text.length / 4);
}

function leadingDocComment(sourceText: string, node: ts.Node): string {
  const ranges = ts.getLeadingCommentRanges(sourceText, node.getFullStart());
  if (!ranges || ranges.length === 0) return "";
  const docs = ranges
    .map((r) => sourceText.slice(r.pos, r.end))
    .filter((c) => c.startsWith("/**"));
  return docs.length > 0 ? `${docs[docs.length - 1]}\n` : "";
}

function slimTypeScriptAst(sourceText: string, filePath: string): string {
  const sf = ts.createSourceFile(filePath, sourceText, ts.ScriptTarget.Latest, true);
  const out: string[] = [];

  for (const stmt of sf.statements) {
    const doc = leadingDocComment(sourceText, stmt);

    if (
      ts.isImportDeclaration(stmt) ||
      ts.isExportDeclaration(stmt) ||
      ts.isInterfaceDeclaration(stmt) ||
      ts.isTypeAliasDeclaration(stmt) ||
      ts.isEnumDeclaration(stmt)
    ) {
      out.push(doc + stmt.getText(sf));
      continue;
    }

    if (ts.isFunctionDeclaration(stmt)) {
      const sigEnd = stmt.body ? stmt.body.getStart(sf) : stmt.getEnd();
      const sig = sourceText.slice(stmt.getStart(sf), sigEnd).trimEnd();
      out.push(`${doc}${sig} { /* ... */ }`);
      continue;
    }

    if (ts.isClassDeclaration(stmt)) {
      const headerEnd = stmt.members.pos > stmt.getStart(sf) ? stmt.members.pos : stmt.getEnd();
      const rawHeader = sourceText.slice(stmt.getStart(sf), headerEnd).trimEnd();
      const headerLine = rawHeader.endsWith("{") ? rawHeader : `${rawHeader} {`;
      const memberLines: string[] = [];

      for (const member of stmt.members) {
        const mDoc = leadingDocComment(sourceText, member);
        const mDocIndented = mDoc ? `  ${mDoc.trimEnd()}\n` : "";
        if (ts.isMethodDeclaration(member) || ts.isConstructorDeclaration(member) || ts.isGetAccessorDeclaration(member) || ts.isSetAccessorDeclaration(member)) {
          const mEnd = member.body ? member.body.getStart(sf) : member.getEnd();
          const mSig = sourceText.slice(member.getStart(sf), mEnd).trimEnd();
          memberLines.push(`${mDocIndented}  ${mSig} { /* ... */ }`);
        } else {
          memberLines.push(`${mDocIndented}  ${member.getText(sf)}`);
        }
      }
      out.push(`${doc}${headerLine}\n${memberLines.join("\n")}\n}`);
      continue;
    }

    if (ts.isVariableStatement(stmt)) {
      const decls = stmt.declarationList.declarations;
      const hasFnInit = decls.some(
        (d) => d.initializer && (ts.isArrowFunction(d.initializer) || ts.isFunctionExpression(d.initializer)),
      );
      if (hasFnInit) {
        const flags = stmt.modifiers?.map((m) => m.getText(sf)).join(" ");
        const prefix = flags ? `${flags} ` : "";
        const kw = (stmt.declarationList.flags & ts.NodeFlags.Const) !== 0 ? "const" : "let";
        const parts = decls.map((d) => {
          if (d.initializer && (ts.isArrowFunction(d.initializer) || ts.isFunctionExpression(d.initializer))) {
            const fn = d.initializer;
            const bodyStart = ts.isBlock(fn.body) ? fn.body.getStart(sf) : fn.body.getStart(sf);
            const sig = sourceText.slice(d.getStart(sf), bodyStart).trimEnd();
            return `${sig} { /* ... */ }`;
          }
          return d.getText(sf);
        });
        out.push(`${doc}${prefix}${kw} ${parts.join(", ")};`);
      } else {
        out.push(doc + stmt.getText(sf));
      }
      continue;
    }

    // Preserve short top-level statements, collapse multi-line blocks
    const text = stmt.getText(sf);
    if (text.split("\n").length <= 4) {
      out.push(doc + text);
    }
  }

  return out.join("\n\n").trim();
}

function slimPython(sourceText: string): string {
  const lines = sourceText.split(/\r?\n/);
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (
      trimmed.startsWith("import ") ||
      trimmed.startsWith("from ") ||
      trimmed.startsWith("@")
    ) {
      out.push(line);
      i++;
      continue;
    }

    const classMatch = /^(\s*)class\s+.+:\s*$/.exec(line);
    if (classMatch) {
      out.push(line);
      i++;
      continue;
    }

    const defMatch = /^(\s*)(?:async\s+)?def\s+.+$/.exec(line);
    if (defMatch) {
      const indent = defMatch[1].length;
      out.push(line);
      i++;
      // Handle multi-line signature until ':'
      while (i < lines.length && !lines[i - 1].trimEnd().endsWith(":")) {
        out.push(lines[i]);
        i++;
      }
      // Preserve immediate docstring if present
      if (i < lines.length && (lines[i].trim().startsWith('"""') || lines[i].trim().startsWith("'''"))) {
        const quote = lines[i].trim().slice(0, 3);
        out.push(lines[i]);
        if (lines[i].trim().length > 3 && lines[i].trim().endsWith(quote)) {
          i++;
        } else {
          i++;
          while (i < lines.length) {
            out.push(lines[i]);
            if (lines[i].includes(quote)) {
              i++;
              break;
            }
            i++;
          }
        }
      }
      out.push(`${" ".repeat(indent + 4)}...`);
      // Skip function body
      while (i < lines.length) {
        const bodyLine = lines[i];
        if (bodyLine.trim() === "") {
          i++;
          continue;
        }
        const currIndent = bodyLine.length - bodyLine.trimStart().length;
        if (currIndent <= indent) break;
        i++;
      }
      continue;
    }

    // Keep top-level constants/type aliases
    if (trimmed !== "" && !trimmed.startsWith("#") && line.length === line.trimStart().length) {
      out.push(line);
    }
    i++;
  }

  return out.join("\n").trim();
}

function slimBraceLanguage(sourceText: string): string {
  const lines = sourceText.split(/\r?\n/);
  const out: string[] = [];
  let depth = 0;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed === "" || trimmed.startsWith("//") || trimmed.startsWith("/*") || trimmed.startsWith("*")) {
      continue;
    }
    const opens = (line.match(/\{/g) ?? []).length;
    const closes = (line.match(/\}/g) ?? []).length;

    if (depth === 0) {
      if (opens > closes && !trimmed.startsWith("struct ") && !trimmed.startsWith("pub struct ") && !trimmed.startsWith("interface ") && !trimmed.startsWith("class ") && !trimmed.startsWith("pub enum ") && !trimmed.startsWith("enum ")) {
        out.push(line.replace(/\{.*$/, "{ /* ... */ }"));
      } else {
        out.push(line);
      }
    } else if (depth === 1 && opens > closes) {
      out.push(line.replace(/\{.*$/, "{ /* ... */ }"));
    } else if (depth === 1 && closes > opens && trimmed === "}") {
      out.push(line);
    }

    depth = Math.max(0, depth + opens - closes);
  }

  return out.join("\n").trim();
}

/**
 * Compress a source file into an AST/structural skeleton preserving imports, types,
 * class/function signatures, and docstrings while stripping implementation bodies.
 */
export function slimSource(sourceText: string, filePath: string): string {
  const lang = detectLanguage(filePath);
  if (lang === "typescript" || lang === "javascript") {
    return slimTypeScriptAst(sourceText, filePath);
  }
  if (lang === "python") {
    return slimPython(sourceText);
  }
  if (lang === "rust" || lang === "go" || lang === "java") {
    return slimBraceLanguage(sourceText);
  }
  // Fallback for config/markdown: strip blank lines
  return sourceText
    .split(/\r?\n/)
    .filter((l) => l.trim() !== "")
    .join("\n");
}
