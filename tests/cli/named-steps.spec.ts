import { test, expect } from "@playwright/test";
import { execFile } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";

// `steps("name", from, build)`: a part with a name. Played, each of its steps says which group it belongs to and which play of it
// (the same part twice is two groups); the manifest says the same for the flow's steps, so Studio can fold them.
const exec = promisify(execFile);
const CLI = join(import.meta.dirname, "..", "..", "bin", "waygraph");
const dir = join(import.meta.dirname, ".tmp-named-steps");

test.afterAll(() => rm(dir, { recursive: true, force: true }));

test("a named part's steps are logged as a group, once for each play of it", async () => {
  test.setTimeout(90_000);
  await mkdir(join(dir, "src", "flows"), { recursive: true });
  await writeFile(
    join(dir, "src", "flows", "parts.flow.ts"),
    `import { checkpoint, defineMethodBlock, defineNavBlock, map, steps } from "waygraph";
const Home = checkpoint("Home");
const open = defineNavBlock({ name: "open", checkpoint: Home, url: "data:text/html,<h1>ok</h1>" });
const a = defineMethodBlock({ name: "step-a", from: Home, to: Home, act: async () => {}, verify: [] });
const b = defineMethodBlock({ name: "step-b", from: Home, to: Home, act: async () => {}, verify: [] });
export const both = steps("Do a then b", Home, (m) => m.method(a).method(b));
export const quiet = steps(Home, (m) => m.method(a));
export const partsFlow = map().gotoPage(open).steps(both).steps(quiet).steps(both);
`,
  );
  await exec(process.execPath, [CLI, "run", "partsFlow", dir], { env: { ...process.env, WAYGRAPH_HEADED: "0" }, timeout: 80_000 });
  const runs = join(dir, ".waygraph", "runs");
  const log = readdirSync(runs).find((f) => f.endsWith(".jsonl"))!;
  const starts = readFileSync(join(runs, log), "utf8").trim().split("\n").map((l) => JSON.parse(l) as { type: string; block: string; group?: { name: string; id: number } }).filter((e) => e.type === "step:start");
  expect(starts.map((s) => [s.block, s.group?.name ?? null])).toEqual([
    ["open", null],
    ["step-a", "Do a then b"],
    ["step-b", "Do a then b"],
    ["step-a", null],
    ["step-a", "Do a then b"],
    ["step-b", "Do a then b"],
  ]);
  // The two plays of the same part are two groups.
  expect(starts[1]!.group!.id).toBe(starts[2]!.group!.id);
  expect(starts[4]!.group!.id).not.toBe(starts[1]!.group!.id);
});
