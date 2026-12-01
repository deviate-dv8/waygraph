// The parts of the overlay a demo leaves out: the config's demo.overlay (WAYGRAPH_OVERLAY_HIDE), over which the flow playing says
// its own (`map({ overlay })`, set before each step).
import { envString } from "../../engine/env.js";
import type { OverlaySettings } from "../../engine/flow/map-options.js";

/** A part of the demo's overlay that can be left out. */
export type OverlayPart = "banner" | "panel" | "checks" | "todos" | "calls";

/** The playing flow's say, kept for the process: src and dist (or two installs) must see the same one. */
const flow = ((globalThis as { [k: symbol]: { say?: OverlaySettings } | undefined })[Symbol.for("waygraph.flowOverlay")] ??= {});

/** The flow now playing says which parts show (`map({ overlay })`); undefined: it says nothing. */
export function setFlowOverlay(say: OverlaySettings | undefined): void {
  if (say) flow.say = say;
  else delete flow.say;
}

/** Whether the demo leaves `part` out: the flow's own setting first, else the config's. */
export function overlayHides(part: OverlayPart): boolean {
  const own = flow.say?.[part];
  if (own !== undefined) return !own;
  return (envString("WAYGRAPH_OVERLAY_HIDE") ?? "").split(",").map((p) => p.trim()).includes(part);
}
