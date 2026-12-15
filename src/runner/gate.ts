// How flows that wait for each other know the others are done, in any process: `waygraph test` makes a folder, and a flow that
// finishes leaves a file in it saying how (`passed`, `failed`, `skipped`, `blocked`). A flow that waits polls for its flows' files.
// Plain files, so Playwright's workers and every environment's own `waygraph test` see the same thing with no server.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

/** How a flow ended. `blocked`: not played, because a flow it waits for did not pass. `skipped` (left out, no data) doesn't hold others back. */
export type Outcome = "passed" | "failed" | "skipped" | "blocked";

const fileOf = (dir: string, flow: string) => join(dir, encodeURIComponent(flow));

/** Records how `flow` ended. */
export function settle(dir: string, flow: string, outcome: Outcome): void {
  mkdirSync(dir, { recursive: true });
  writeFileSync(fileOf(dir, flow), outcome);
}

/** How `flow` ended, or undefined while it hasn't. */
export function outcomeOf(dir: string, flow: string): Outcome | undefined {
  return existsSync(fileOf(dir, flow)) ? (readFileSync(fileOf(dir, flow), "utf8") as Outcome) : undefined;
}

/** Waits until every flow in `waits` has ended; resolves to the first that didn't pass (failed or blocked), or undefined when all can be followed. */
export async function waitForFlows(dir: string, waits: readonly string[], pollMs = 250): Promise<string | undefined> {
  for (;;) {
    const ended = waits.map((flow) => [flow, outcomeOf(dir, flow)] as const);
    const bad = ended.find(([, outcome]) => outcome === "failed" || outcome === "blocked");
    if (bad) return bad[0];
    if (ended.every(([, outcome]) => outcome !== undefined)) return undefined;
    await sleep(pollMs);
  }
}
