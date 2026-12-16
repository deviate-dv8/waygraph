import { test, expect } from "@playwright/test";
import { execFile } from "node:child_process";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";

// .together(...): steps of different panes that play at the same time (a race). Every branch plays to its end, and the step
// fails naming each branch that failed.
const exec = promisify(execFile);
const CLI = join(import.meta.dirname, "..", "..", "bin", "waygraph");
const dir = join(import.meta.dirname, ".tmp-together");
test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  await mkdir(join(dir, "src", "map"), { recursive: true });
  await mkdir(join(dir, "src", "flows"), { recursive: true });
  await writeFile(
    join(dir, "src", "map", "app.block.ts"),
    `import { definePageBlock } from "waygraph";
const slow = (ms: number, fail = false) => async (p: import("@playwright/test").Page) => {
  await p.waitForTimeout(ms);
  if (fail) throw new Error("the button was gone");
};
export const App = definePageBlock({
  name: "page-app",
  checkpoint: "App",
  url: "data:text/html,<h1>app</h1>",
  do: (self) => ({
    wait: self.method({ act: slow(1500) }),
    again: self.method({ act: slow(100) }),
    breaks: self.method({ act: slow(100, true) }),
  }),
});
`,
  );
  await writeFile(
    join(dir, "src", "flows", "race.flow.ts"),
    `import { map, pane } from "waygraph";
import { App } from "../map/app.block.js";
const Left = pane("left");
const Right = pane("right");
export const raceFlow = map({ panes: [Left, Right] })
  .in(Left).gotoPage(App)
  .in(Right).gotoPage(App)
  .together(
    (m) => m.in(Left).method(App.do.wait).method(App.do.again),
    (m) => m.in(Right).method(App.do.wait),
  )
  .in(Left).method(App.do.again);
export const brokenFlow = map({ panes: [Left, Right] })
  .in(Left).gotoPage(App)
  .in(Right).gotoPage(App)
  .together(
    (m) => m.in(Left).method(App.do.breaks),
    (m) => m.in(Right).method(App.do.wait).method(App.do.again),
  );
`,
  );
});
test.afterAll(() => rm(dir, { recursive: true, force: true }));

const run = (flow: string) =>
  exec(process.execPath, [CLI, "run", flow, dir], { env: { ...process.env, WAYGRAPH_HEADED: "0", FORCE_COLOR: "0", WAYGRAPH_RUN_LOG: join(dir, "runs") }, timeout: 90_000 }).then(
    ({ stdout }) => ({ code: 0, stdout, stderr: "" }),
    (err: { code: number; stdout: string; stderr: string }) => ({ code: err.code, stdout: err.stdout, stderr: err.stderr }),
  );
const events = async () => {
  const log = (await readdir(join(dir, "runs"))).filter((f) => f.endsWith(".jsonl")).sort().at(-1)!;
  return (await readFile(join(dir, "runs", log), "utf8")).split("\n").filter(Boolean).map((l) => JSON.parse(l) as { type: string; block: string; pane?: string; at: number; index: number; error?: string });
};

test("both panes act at the same time: the step takes as long as the longest branch, not the sum", async () => {
  test.setTimeout(100_000);
  const { code } = await run("raceFlow");
  expect(code).toBe(0);
  const all = await events();
  const waits = all.filter((e) => e.type === "step:start" && e.block.endsWith("-wait"));
  expect(waits.map((e) => e.pane).sort()).toEqual(["left", "right"]);
  // They started together (a few hundred ms apart at most), not one after the other (1.5 s).
  expect(Math.abs(waits[0]!.at - waits[1]!.at)).toBeLessThan(700);
  // Every step has its own start and end: the branches never ended each other's.
  const starts = all.filter((e) => e.type === "step:start" && e.pane).length;
  const ends = all.filter((e) => e.type === "step:end" && all.some((s) => s.type === "step:start" && s.index === e.index && s.pane)).length;
  expect(ends).toBe(starts);
});

test("a failing branch doesn't stop the other: it plays to its end and the step names who failed", async () => {
  test.setTimeout(100_000);
  const { code, stdout, stderr } = await run("brokenFlow");
  expect(code).not.toBe(0);
  expect(stdout + stderr).toContain("together: 1 of 2 failed");
  expect(stdout + stderr).toContain("in left: ");
  const all = await events();
  // The right pane's second step still played after the left pane failed.
  expect(all.some((e) => e.type === "step:start" && e.pane === "right" && e.block.endsWith("-again"))).toBe(true);
});
