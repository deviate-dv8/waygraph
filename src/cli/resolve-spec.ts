// What a `waygraph run|demo` plays: --blocks, --steps (a one-off, or `@name` for a saved one), or the first argument.
import { setEnv } from "../engine/env.js";
import { stepsSpec } from "../runner/plan/spec.js";
import { resolveProjectDir, type RunFlags } from "./flags.js";
import { readScratch, saveScratch } from "./scratch.js";

export function resolveSpec(flags: RunFlags): string | undefined {
  if (flags.steps !== undefined) {
    if (flags.blocks !== undefined) {
      console.error("waygraph: --steps and --blocks both say what to play: use one");
      process.exit(1);
    }
    const proj = resolveProjectDir(flags, 0);
    // `@name` plays a saved one-off again; `--save name` keeps this one.
    if (flags.steps.startsWith("@")) {
      const saved = readScratch(proj, flags.steps.slice(1));
      if (flags.as === undefined && saved.as) setEnv("WAYGRAPH_AS", saved.as);
      return stepsSpec(saved.steps);
    }
    if (flags.save !== undefined) saveScratch(proj, flags.save, { steps: flags.steps, ...(flags.as !== undefined ? { as: flags.as } : {}) });
    return stepsSpec(flags.steps);
  }
  return flags.blocks ?? flags.positionals[0];
}
