import { test, expect } from "@playwright/test";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { join } from "node:path";

/** `waygraph test --plan`: the lanes and what waits for what, without playing a flow. */
const exec = promisify(execFile);
const CLI = join(import.meta.dirname, "..", "..", "bin", "waygraph");
const project = join(import.meta.dirname, "..", "fixtures", "label-waits");
const { CHROME_PATH: _c, CHROMIUM_PATH: _cc, ...env } = process.env;

test("--plan lays the flows over the workers and says what each waits for, and plays nothing", async () => {
  const { stdout } = await exec(process.execPath, [CLI, "test", "--plan"], { cwd: project, env: { ...env, WAYGRAPH_RUN_LOG: "0" } });
  expect(stdout).toContain("5 of 5 flows play, on 4 lanes");
  expect(stdout).toMatch(/guestFlow.*\[after setupFlow\]/);
  expect(stdout).toMatch(/reportFlow.*after guestFlow, memberFlow/);
  expect(stdout).toMatch(/about [\d.]+s in all/);
});

test("--plan --json is the same plan as data, and --label narrows it", async () => {
  const { stdout } = await exec(process.execPath, [CLI, "test", "--plan", "--json", "--label", "checkout"], { cwd: project, env: { ...env, WAYGRAPH_RUN_LOG: "0" } });
  const plan = JSON.parse(stdout) as { flows: { name: string }[]; lanes: { slots: { key: string }[] }[]; wall: number };
  expect(plan.flows.map((f) => f.name).sort()).toEqual(["guestFlow", "memberFlow"]);
  expect(plan.lanes.flatMap((l) => l.slots)).toHaveLength(2);
  expect(plan.wall).toBeGreaterThan(0);
});
