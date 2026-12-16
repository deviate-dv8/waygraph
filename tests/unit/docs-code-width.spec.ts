import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// Code in the docs is written to 80 columns: the page's column fits that and no more, and a longer line makes the block scroll sideways.
const ROOT = join(import.meta.dirname, "..", "..");
const SKIP = new Set(["api", ".vitepress", "node_modules", "public"]);
const pages = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (SKIP.has(name)) return [];
    return statSync(path).isDirectory() ? pages(path) : name.endsWith(".md") ? [path] : [];
  });

describe("docs code blocks", () => {
  it("no code line is longer than 80 columns", () => {
    const long: string[] = [];
    for (const file of [...pages(join(ROOT, "docs")), join(ROOT, "README.md")]) {
      let lang: string | undefined;
      readFileSync(file, "utf8").split("\n").forEach((line, i) => {
        const fence = /^\s*```(\w*)/.exec(line);
        if (fence) {
          lang = lang === undefined ? (fence[1] ?? "") : undefined;
          return;
        }
        // A diagram is drawn, not read as lines; everything else (code, commands, trees, output) is held to the width.
        if (lang !== undefined && lang !== "mermaid" && line.length > 80) long.push(`${file.slice(ROOT.length + 1)}:${i + 1} (${line.length})`);
      });
    }
    assert.deepEqual(long, [], "wrap these lines: prettier --print-width 80 for code, a comment above the line instead of after it for a command, a shorter note in a tree");
  });
});
