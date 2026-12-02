// How `waygraph run` and `waygraph demo` play a flow. The CLI spawns this inside the project (so the project's own
// Playwright is used) with the project dir and the spec ("cartFlow", "loginFlow then add-item"). Every mode plays the
// same steps through the same engine; the mode decides what happens around each step.
import { MemPage } from "../engine/mem/mem.js";
import { envFlag, setEnv } from "../engine/env.js";
import { inRun } from "../engine/run/events.js";
import { withWebServer } from "../runtime/webserver.js";
import { installRunLog } from "../runtime/run-log.js";
import { loadReadBlocks } from "../manifest/read-blocks.js";
import { loadLayouts } from "../manifest/layouts.js";
import { planSteps } from "./plan/plan.js";
import { readOptions, slowMoFor } from "./options.js";
import { openSession } from "./session.js";
import { videoTargetOf } from "../runtime/video-place.js";
import { playSteps } from "./play-steps.js";
import { playBranches } from "./modes/branches.js";
import { runMode } from "./modes/run.js";
import { demoMode, splitDemoMode } from "./modes/demo.js";
import { openSplit } from "./split.js";
import { compareSteps, comparing } from "./compare.js";
import { reportMode } from "./modes/report.js";
import type { Mode, PlayOutcome, PlaySession, PlayStep } from "./mode.js";
import type { PlayOptions } from "./options.js";

export async function play(projectDir: string, spec: string): Promise<void> {
  const options = readOptions();
  const mem = new MemPage();
  await loadReadBlocks(projectDir);
  await loadLayouts(projectDir);
  const planned = await planSteps(projectDir, spec, mem, options);
  const { flows } = planned;
  // --compare: the flow twice, side by side.
  const steps = options.compare ? await compareSteps(projectDir, planned.steps, options.compare) : planned.steps;
  if (options.mode === "branches") return playBranches(flows, mem, options);

  // A flow pinned to an environment (`map({ baseUrl })`) plays there, unless --base-url (or a pool's runner) chose one.
  const pin = flows[0]?.baseUrl;
  if (pin && !envFlag("WAYGRAPH_BASE_URL_FORCED")) {
    options.baseURL = pin;
    setEnv("WAYGRAPH_BASE_URL", pin);
  }
  const slowMo = slowMoFor(options, steps);
  const videoTarget = videoTargetOf(flows, planned.names);
  const { session, close } = await openSession(projectDir, options, mem, slowMo.launch, videoTarget);
  let outcome: PlayOutcome;
  try {
    // A flow with panes, played to be seen: the session's page is their stage.
    const split = await openSplit(projectDir, session, steps, options, videoTarget);
    try {
      const picked = await pickMode(options, session, steps, slowMo.demoBeat, split !== undefined);
      const mode = options.compare ? comparing(picked, steps, options.compare) : picked;
      outcome = await playSteps(steps, session, mode, options.clearSession);
    } finally {
      await split?.close();
    }
  } finally {
    await close();
  }
  if (options.mode !== "report") finish(outcome);
}

function pickMode(options: PlayOptions, session: PlaySession, steps: readonly PlayStep[], demoBeat: number, split: boolean): Mode | Promise<Mode> {
  if (options.mode === "demo") return split ? splitDemoMode(session, steps, options, demoBeat) : demoMode(session, steps, options, demoBeat);
  if (options.mode === "report") return reportMode(session);
  return runMode();
}

function finish(outcome: PlayOutcome): void {
  if (outcome.failedAt) throw outcome.failedAt.error;
  if (outcome.expectedFailure) {
    const { step, reason } = outcome.expectedFailure;
    console.log(`waygraph: chain finished (expected failure on ${step.block.name}) -- ${reason}`);
  } else {
    console.log("waygraph: chain finished -- " + JSON.stringify(outcome.result));
  }
}

/** The process entry the CLI's bootstrap calls: one run (and one run log) per invocation. */
export function startRunner(): void {
  installRunLog();
  const projectDir = process.argv[2] ?? process.cwd();
  const spec = process.argv[3] ?? "";
  inRun(spec, () => withWebServer(projectDir, () => play(projectDir, spec))).catch((err) => {
    console.error(err && err.stack ? err.stack : String(err));
    process.exitCode = 1;
  });
}
