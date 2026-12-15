// Writes every run event to `<dir>/<runId>.jsonl` when WAYGRAPH_RUN_LOG names a folder (the CLI sets it to the project's
// `.waygraph/runs`; `runLog: false` in the config turns it off). This is the run history Waygraph Studio reads.
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { currentStep, onRunEvent, recordArtifact, type RunEvent } from "../engine/run/events.js";
import { keepCalls } from "../engine/run/calls.js";
import { keepScreenshots } from "../engine/run/screenshot.js";
import { envFlag, envString } from "../engine/env.js";

let installed = false;

/** Starts writing run events to the run log. Called by the package entry and the runner; a second call does nothing. */
export function installRunLog(): void {
  if (installed) return;
  installed = true;
  onRunEvent((event) => {
    const dir = envString("WAYGRAPH_RUN_LOG");
    if (!dir || dir === "0") return;
    mkdirSync(dir, { recursive: true });
    const file = join(dir, `${event.runId}.jsonl`);
    appendFileSync(file, JSON.stringify(event) + "\n");
    // Where a tool finds the run's result as data (each step, a failed check's wanted / saw), instead of reading output.
    // On stdout, next to "chain finished" (a clean run keeps stderr empty); JSON mode's stdout is the report alone.
    if (event.type === "run:end" && !envFlag("WAYGRAPH_JSON")) console.log(`waygraph: run log ${file}`);
  });
  // A call's request and response (credentials masked): `<runId>/calls/<step>-<n>.json`, an artifact of its step.
  keepCalls(async ({ runId, step }, n, bodies) => {
    const dir = envString("WAYGRAPH_RUN_LOG");
    if (!dir || dir === "0") return undefined;
    const file = join(dir, runId, "calls", `${String(step).padStart(2, "0")}-${n}.json`);
    mkdirSync(join(dir, runId, "calls"), { recursive: true });
    writeFileSync(file, JSON.stringify(bodies, null, 2));
    recordArtifact("call", file, runId, { index: step, block: "", checkpoint: "" });
    return file;
  });
  // A Block's screenshot (`screenshot: true`): kept with its run (`<runId>/<step>-<block>.png`, recorded as an artifact of
  // that step), and as its page's newest look (`../screenshots/<Checkpoint>.png`, what Waygraph Studio's map shows).
  keepScreenshots(async (shot) => {
    const dir = envString("WAYGRAPH_RUN_LOG");
    const step = currentStep();
    if (!dir || dir === "0" || !step) return;
    const file = join(dir, step.runId, `${String(step.index).padStart(2, "0")}-${fileSafe(shot.block)}${shot.failed ? "-failed" : ""}.png`);
    mkdirSync(join(dir, step.runId), { recursive: true });
    // The page as it is: hiding a demo's overlay for the picture would make it blink on screen (and in the recording).
    await shot.page.screenshot({ path: file, fullPage: shot.fullPage });
    // A page's look on the map is one without waygraph's overlay on it: a run's, not a demo's (and not a failed step's).
    if (!shot.failed && !(await hasOverlay(shot.page))) {
      const pages = join(dir, "..", "screenshots");
      mkdirSync(pages, { recursive: true });
      copyFileSync(file, join(pages, `${fileSafe(shot.checkpoint)}.png`));
    }
    recordArtifact("screenshot", file, step.runId, { index: step.index, block: shot.block, checkpoint: shot.checkpoint });
  });
}

/** A name as a file name: letters, digits, dots, dashes and underscores. */
function fileSafe(name: string): string {
  return name.replace(/[^\w.-]/g, "_");
}

/** Whether waygraph's overlay (a demo's panel, rings, banner) is on the page. */
async function hasOverlay(page: Page): Promise<boolean> {
  return page.evaluate(() => document.getElementById("wg-root") !== null).catch(() => false);
}

/** The folder run logs go to for a project unless the config or the environment says otherwise. */
export function defaultRunLogDir(projectDir: string): string {
  return join(projectDir, ".waygraph", "runs");
}

/** Where accounts with a ttl save their sessions, unless WAYGRAPH_SESSIONS says otherwise. */
export function defaultSessionsDir(projectDir: string): string {
  return join(projectDir, ".waygraph", "sessions");
}

/** A recorded run's events, from the project's run log (where WAYGRAPH_RUN_LOG points, else the default folder). */
export function readRunLog(projectDir: string, runId: string): RunEvent[] {
  const dir = envString("WAYGRAPH_RUN_LOG");
  const file = join(dir && dir !== "0" ? dir : defaultRunLogDir(projectDir), `${runId.replace(/\.jsonl$/, "")}.jsonl`);
  if (!existsSync(file)) throw new Error(`waygraph: no run log for "${runId}" (looked for ${file})`);
  return readFileSync(file, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line) as RunEvent);
}

/** How long each flow took the last time it played (ms), from the run logs: what spreads flows over environments evenly. */
export function lastDurations(projectDir: string): Map<string, number> {
  const dir = defaultRunLogDir(projectDir);
  const out = new Map<string, number>();
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir).filter((n) => n.endsWith(".jsonl")).sort()) {
    const events = readRunLog(projectDir, name.replace(/\.jsonl$/, ""));
    const flows = [...new Set(events.flatMap((e) => (e.type === "run:mem" ? [e.flow] : [])))];
    const end = events.find((e) => e.type === "run:end");
    // A run of one flow, passed or failed: its time is that flow's; a chain's isn't any one flow's.
    if (flows.length === 1 && end && "ms" in end && typeof end.ms === "number") out.set(flows[0] as string, end.ms);
  }
  return out;
}
