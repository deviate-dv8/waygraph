import { test, expect } from "@playwright/test";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { writeFile, mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { createRequire } from "node:module";

const exec = promisify(execFile);
const node = process.execPath;
const CLI = join(import.meta.dirname, "..", "..", "dist", "cli", "cli.js");
// `waygraph validate` dynamically imports the .ts flow fixtures below - real users always go
// through bin/waygraph, which registers this loader before spawning dist/cli/cli.js; spawning
// dist/cli/cli.js bare here skips that, so Node (any version without native .ts import - i.e. below
// 23.6) throws "Unknown file extension .ts" instead of actually validating.
const tsxEsm = createRequire(import.meta.url).resolve("tsx/esm");

// Plain object literals, no `import { ... } from "waygraph"` - a Flow is a
// duck-typed shape (`.run`, `.blocks()`), and these fixtures avoid needing their own
// node_modules for the happy-path list/validate checks.
const VALID_FLOW = `
export const DemoFlow = {
  async run() {
    return { __state: "Done" };
  },
  blocks() {
    return [{ name: "done" }];
  },
};
`;

const BROKEN_FLOW = `
import { thisDoesNotExist } from "nowhere";
export const BrokenFlow = {
  async run() {
    return thisDoesNotExist;
  },
};
`;

async function withTmpProject(name: string, files: Record<string, string>, run: (dir: string) => Promise<void>) {
  const tmpDir = join(import.meta.dirname, `.tmp-${name}`);
  await mkdir(join(tmpDir, "src", "flows"), { recursive: true });
  for (const [rel, contents] of Object.entries(files)) {
    await writeFile(join(tmpDir, "src", "flows", rel), contents);
  }
  try {
    await run(tmpDir);
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
}

test("waygraph --help prints usage", async () => {
  const { stdout } = await exec(node, [CLI, "--help"]);
  expect(stdout).toContain("waygraph");
  for (const name of ["list", "init", "auto", "run", "demo", "test", "graph", "check", "studio", "info", "context", "gen"]) expect(stdout).toMatch(new RegExp(`^  ${name}\\b`, "m"));
  // The flags are on the command that takes them.
  const demo = (await exec(node, [CLI, "demo", "--help"])).stdout;
  for (const flag of ["--blocks", "--auto-play-video", "--auto-next", "--non-headless"]) expect(demo).toContain(flag);
});

test("waygraph --help lists the primary verbs and no removed aliases", async () => {
  const { stdout } = await exec(node, [CLI, "--help"]);
  expect(stdout).toMatch(/^  demo\b/m);
  expect(stdout).toMatch(/^  run\b/m);
  expect(stdout).not.toMatch(/\bwaygraph chain\b|--autoplay|--detach/);
});

test("waygraph list discovers flow files", async () => {
  await withTmpProject("list-basic", { "demo.flow.ts": VALID_FLOW }, async (dir) => {
    const { stdout } = await exec(node, [CLI, "list", dir]);
    expect(stdout).toContain("DemoFlow");
  });
});

test("waygraph list reports no flows found", async () => {
  await withTmpProject("list-empty", {}, async (dir) => {
    const { stdout } = await exec(node, [CLI, "list", dir]);
    expect(stdout).toContain("no flows found");
  });
});

test("waygraph validate succeeds on valid flows", async () => {
  await withTmpProject("validate-ok", { "demo.flow.ts": VALID_FLOW }, async (dir) => {
    const { stdout } = await exec(node, ["--import", tsxEsm, CLI, "validate", dir]);
    expect(stdout).toContain("OK");
    expect(stdout).toContain("DemoFlow");
  });
});

test("waygraph validate fails on broken import", async () => {
  await withTmpProject("validate-broken", { "broken.flow.ts": BROKEN_FLOW }, async (dir) => {
    await expect(exec(node, ["--import", tsxEsm, CLI, "validate", dir])).rejects.toMatchObject({
      stdout: expect.stringContaining("FAIL"),
    });
  });
});

test("waygraph with unknown command prints error", async () => {
  await expect(exec(node, [CLI, "bogus"])).rejects.toMatchObject({
    stderr: expect.stringContaining("unknown command 'bogus'"),
  });
});
