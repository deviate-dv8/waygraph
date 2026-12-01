// What the stepper's panels show about the run as a whole and about the current step.
import type { MemPage } from "../../engine/mem/mem.js";
import type { SomeBlock } from "../../engine/block/some-block.js";
import type { DemoPace } from "../../engine/stub/pace.js";
import type { HighlightStyleDefaults } from "../../engine/stub/ring.js";
import type { StepperRefs, WgPage } from "../types.js";
import type { createOverlayStage } from "../overlay/overlay-stage.js";
import type { Gate } from "./gate.js";
import type { Pacing } from "./pacing.js";
import { envFlag, envString } from "../../engine/env.js";
import type { OverlaySettings } from "../../engine/flow/map-options.js";

/** A step as the stepper sees it (the runner's PlayStep). */
export interface StepperStep {
  block: SomeBlock & { description?: string; fastForward?: boolean; demoPace?: DemoPace; __waygraphKind?: string; __waygraphNavClick?: unknown };
  episodeNumber?: number | undefined;
  episodeTitle?: string | undefined;
  flowTitle?: string | undefined;
  flowDescription?: string | undefined;
  expectedFailureReason?: string | undefined;
  demoPace?: DemoPace | undefined;
  overlay?: OverlaySettings | undefined;
  highlightStyle?: HighlightStyleDefaults | undefined;
  wasFastForward?: boolean | undefined;
}

/** The stepper's state for the whole run. */
export interface StepperContext {
  page: WgPage;
  mem: MemPage;
  steps: readonly StepperStep[];
  stage: ReturnType<typeof createOverlayStage>;
  gate: Gate;
  pacing: Pacing;
  refs: StepperRefs;
  title: string | undefined;
  stepperMode: "full" | "carousel";
  /** A title set by a stub (`ctx.title`) names the flow from that step on, until another stub sets a new one. */
  stickyTitle: string | undefined;
  allEpisodes: { episodeNumber: number; episodeTitle: string }[];
}

/** The current step: where it sits in its episode, and what its before panel showed. */
export interface StepView {
  index: number;
  step: StepperStep;
  /** The breadcrumb is this step's episode ("1st of 2"), or the whole chain when there are no episodes. */
  moduleNames: string[];
  moduleDescriptions: string[];
  moduleIndex: number;
  justEnteredEpisode: boolean;
  overlayTitle: string;
  overlayTodoPos: string | undefined;
}

export function episodesOf(steps: readonly StepperStep[]): StepperContext["allEpisodes"] {
  const episodes: StepperContext["allEpisodes"] = [];
  for (const s of steps) {
    if (s.episodeNumber && !episodes.some((e) => e.episodeNumber === s.episodeNumber)) {
      episodes.push({ episodeNumber: s.episodeNumber, episodeTitle: s.episodeTitle ?? "" });
    }
  }
  return episodes;
}

export function viewOf(ctx: StepperContext, index: number): StepView {
  const step = ctx.steps[index]!;
  const indices = step.episodeNumber
    ? ctx.steps.flatMap((s, i) => (s.episodeNumber === step.episodeNumber ? [i] : []))
    : ctx.steps.map((_s, i) => i);
  const moduleIndex = indices.indexOf(index);
  return {
    index,
    step,
    moduleNames: indices.map((i) => ctx.steps[i]!.block.name),
    moduleDescriptions: indices.map((i) => ctx.steps[i]!.block.description || ""),
    moduleIndex,
    justEnteredEpisode: moduleIndex === 0 && step.episodeNumber !== undefined,
    overlayTitle: ctx.title || "waygraph stepper",
    overlayTodoPos: undefined,
  };
}

/** Video and --mini get the compact pill; never false, so the person's Hide/Show choice wins otherwise. */
export function forceCollapsed(): true | undefined {
  return envString("WAYGRAPH_VIDEO") || envFlag("WAYGRAPH_MINI") ? true : undefined;
}

