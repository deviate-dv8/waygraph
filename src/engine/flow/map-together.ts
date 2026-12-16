// `.together(...)`: steps of different panes that play at the same time. Each branch is its own chain of steps in its own pane,
// played the way a flow plays (verify, expect, read, screenshot after every step); the step ends when every branch has ended, and
// fails when any did, naming each one that failed (a race test wants both outcomes, not the first).
import { mark } from "../block/mark.js";
import { copyWaygraphRuntime } from "../block/block.js";
import type { SomeBlock } from "../block/some-block.js";
import { messageOf } from "../errors.js";
import { joinSteps } from "../run/connect.js";
import { inBranch } from "../run/events.js";
import { runSteps } from "../run/run.js";
import { paneOf } from "../run/pane-page.js";
import { stayingStep } from "./map-steps.js";

/** The step made of `branches`, each a chain of the steps one pane plays. */
export function togetherStep(branches: readonly (readonly SomeBlock[])[]): SomeBlock {
  const joined = branches.map((chain) => chain.reduce((a, b) => joinSteps(a, b)));
  const panes = branches.map((chain) => paneOf(chain[0] as SomeBlock)?.name ?? "?");
  const step = stayingStep("together", `Plays ${panes.join(" and ")} at the same time.`, async (page, mem) => {
    const settled = await Promise.allSettled(
      joined.map((entry) => inBranch(() => runSteps(entry, undefined, page.context(), mem, 5000, { page, closeOnFinish: false }))),
    );
    const failed = settled.flatMap((result, i) => (result.status === "rejected" ? [`in ${panes[i]}: ${messageOf(result.reason)}`] : []));
    if (failed.length) throw new Error(`together: ${failed.length} of ${branches.length} failed\n${failed.join("\n")}`);
  });
  // What the branches need from mem is what the step needs: the run's preflight and mem stubs see it, not only the branch's own.
  const requires = [...new Map(branches.flat().flatMap((b) => b.requires ?? []).map((k) => [k.name, k])).values()];
  const result: SomeBlock = requires.length ? { ...step, requires } : step;
  copyWaygraphRuntime(step, result);
  mark(result, "__waygraphTogether", branches.map((chain) => chain.map((b) => b.name)));
  return result;
}

/** The names of the steps each branch of a `together` step plays, when it is one. */
export function togetherOf(block: object): string[][] | undefined {
  return (block as { __waygraphTogether?: string[][] }).__waygraphTogether;
}
