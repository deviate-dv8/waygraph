import { test, expect } from "@playwright/test";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { readdirSync, readFileSync } from "node:fs";
import { rm } from "node:fs/promises";
import { join } from "node:path";

/** A label's `after`: its flows start once the flows it follows have ended, and aren't played when one of them didn't pass. */

const exec = promisify(execFile);
const CLI = join(import.meta.dirname, "..", "..", "bin", "waygraph");
const project = join(import.meta.dirname, "..", "fixtures", "label-waits");
const { CHROME_PATH: _c, CHROMIUM_PATH: _cc, ...env } = process.env;
test.describe.configure({ mode: "serial" });

interface Played {
  status: string;
  start: number;
  end: number;
}

async function played(args: string[], extra: Record<string, string> = {}): Promise<Record<string, Played>> {
  const run = exec(process.execPath, [CLI, "test", "--reporter=json", ...args], { cwd: project, env: { ...env, WAYGRAPH_HEADED: "0", WAYGRAPH_RUN_LOG: "0", ...extra } });
  const { stdout } = await run.catch((failed: { stdout: string }) => failed);
  const out: Record<string, Played> = {};
  const walk = (suite: { specs?: { title: string; tests: { results: { status: string; startTime: string; duration: number }[] }[] }[]; suites?: unknown[] }) => {
    for (const spec of suite.specs ?? []) {
      for (const t of spec.tests) {
        const r = t.results[0];
        if (r) out[spec.title.split(" › ").pop()!] = { status: r.status, start: Date.parse(r.startTime), end: Date.parse(r.startTime) + r.duration };
      }
    }
    for (const s of (suite.suites ?? []) as never[]) walk(s);
  };
  for (const s of (JSON.parse(stdout) as { suites: unknown[] }).suites) walk(s as never);
  return out;
}

test("flows that follow a label start after it ended, and the rest play at once", async () => {
  const flows = await played([]);
  expect(Object.values(flows).map((f) => f.status)).toEqual(Array(5).fill("passed"));
  // A test that follows others is started with the rest and waits; it can't end before the flows it waits for.
  for (const follower of ["guestFlow", "memberFlow"]) expect(flows[follower]!.end).toBeGreaterThanOrEqual(flows["setupFlow"]!.end);
  for (const follower of ["guestFlow", "memberFlow"]) expect(flows["reportFlow"]!.end).toBeGreaterThanOrEqual(flows[follower]!.end);
  expect(flows["freeFlow"]!.end).toBeLessThan(flows["setupFlow"]!.end);
});

test("a flow whose dependency failed is not played, and neither is what waits for it", async () => {
  const flows = await played([], { WAITS_SETUP: "bad" });
  expect(Object.fromEntries(Object.entries(flows).map(([n, f]) => [n, f.status]))).toEqual({ setupFlow: "failed", guestFlow: "skipped", memberFlow: "skipped", reportFlow: "skipped", freeFlow: "passed" });
});

test("a label picked on its own plays without waiting for what isn't in the run", async () => {
  const flows = await played(["--label", "reports"]);
  expect(Object.fromEntries(Object.entries(flows).map(([n, f]) => [n, f.status]))).toEqual({ reportFlow: "passed" });
});

test("a parent label picks the labels beneath it", async () => {
  const flows = await played(["--label", "checkout"]);
  expect(Object.keys(flows).sort()).toEqual(["guestFlow", "memberFlow"]);
});

test("every run of one waygraph test says which test it is part of, and the worker that played it", async () => {
  const logs = join(project, ".tmp-runs");
  await rm(logs, { recursive: true, force: true });
  try {
    await played([], { WAYGRAPH_RUN_LOG: logs });
    const starts = readdirSync(logs).filter((f) => f.endsWith(".jsonl")).map((f) => JSON.parse(readFileSync(join(logs, f), "utf8").split("\n")[0]!) as { type: string; test?: string; worker?: number });
    expect(starts).toHaveLength(5);
    expect(new Set(starts.map((s) => s.test)).size).toBe(1);
    expect(starts.every((s) => typeof s.worker === "number")).toBe(true);
  } finally {
    await rm(logs, { recursive: true, force: true });
  }
});
