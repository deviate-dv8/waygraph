import { useProjectBaseUrl } from "../../runtime/waygraph-config.js";
import { applyDemoDefaults, applyRunFlags, parseRunFlags, resolveProjectDir } from "../flags.js";
import { resolveSpec } from "../resolve-spec.js";
import { runChain, runChainWith } from "../run-chain.js";
import { hostOf, urlsOf } from "../../engine/base-url.js";
import { Claims, planPool } from "../../runner/pool.js";
import { lastDurations } from "../../runtime/run-log.js";
import { projectDirOf } from "../util.js";
import { flowsWithLabels } from "./list.js";
import { envFlag, envString, setEnv } from "../../engine/env.js";

export async function runCase(args: string[]): Promise<void> {
      const flags = parseRunFlags(args.slice(1), "run");
      applyRunFlags(flags);
      const spec = resolveSpec(flags);
      if (flags.label !== undefined) return runLabelled("run", flags.label, flags.blocks, flags.positionals[0]);
      if (!spec) {
        console.error(
          "waygraph run: missing flow/spec — e.g.\n" +
            "  waygraph run src/flows/shop.flow.ts\n" +
            "  waygraph run --blocks shopFlow\n" +
            "  waygraph list   # file → export map\n" +
            "  Flags: --blocks --data --mem-stub --non-headless --video [dir] --step/--no-step",
        );
        process.exit(1);
      }
      const proj = projectDirOf("run", flags.blocks || flags.steps ? resolveProjectDir(flags, 0) : flags.positionals[1]);
      await useProjectBaseUrl(proj);
      await runChain(proj, spec);
      return;
}

export async function demoCase(args: string[]): Promise<void> {
      const flags = parseRunFlags(args.slice(1), "demo");
      applyRunFlags(flags, { allowAutoPlayVideo: true, allowDemoUi: true });
      const spec = resolveSpec(flags);
      if (flags.label !== undefined) return runLabelled("demo", flags.label, flags.blocks, flags.positionals[0]);
      if (!spec) {
        console.error(
          "waygraph demo: missing flow/spec — e.g.\n" +
            "  waygraph demo src/flows/shop.flow.ts\n" +
            "  waygraph demo --blocks shopFlow\n" +
            "  Flags: --blocks --data --mem-stub --auto-next --fast --full --mini --ff-expand --ff-disabled --auto-play-video --title --base-url --video",
        );
        process.exit(1);
      }
      const proj = projectDirOf("demo", flags.blocks || flags.steps ? resolveProjectDir(flags, 0) : flags.positionals[1]);
      if (flags.step === undefined && envString("WAYGRAPH_STEP") === undefined) {
        setEnv("WAYGRAPH_STEP", "1");
      }
      await applyDemoDefaults(proj);
      console.error(
        `waygraph demo: STEP=${envFlag("WAYGRAPH_STEP") ? "on" : "off"}` +
          ` AUTO_NEXT=${envFlag("WAYGRAPH_AUTOPLAY") ? "on" : "off"}` +
          ` HEADED=${envString("WAYGRAPH_HEADED") === "0" ? "off" : "on"}` +
          ` BASE_URL=${envString("WAYGRAPH_BASE_URL") ?? "(unset)"}` +
          (envString("WAYGRAPH_VIDEO") ? ` VIDEO=${envString("WAYGRAPH_VIDEO")}` : "") +
          (envString("WAYGRAPH_TITLE") ? ` TITLE=${JSON.stringify(envString("WAYGRAPH_TITLE"))}` : ""),
      );
      await runChain(proj, spec);
      return;
}

/**
 * `waygraph run|demo --label a,b`: every flow carrying one of the labels, one after another, each as its own run (its own browser,
 * its own video at its `map({ video })` key). A flow that fails doesn't stop the rest; the exit code is non-zero when any did.
 * The project is the folder given (default: here); a spec (--blocks) next to --label is a mistake.
 */
async function runLabelled(command: "run" | "demo", label: string, spec: string | undefined, dir: string | undefined): Promise<void> {
  if (spec) {
    console.error(`waygraph ${command}: --label picks the flows; drop --blocks "${spec}" (or drop --label)`);
    process.exit(1);
  }
  const proj = projectDirOf(command, dir);
  let flows: Awaited<ReturnType<typeof flowsWithLabels>>;
  try {
    flows = await flowsWithLabels(proj, label);
  } catch (err) {
    console.error(`waygraph ${command}: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
  if (flows.length === 0) {
    console.error(`waygraph ${command}: no flow carries ${label}`);
    process.exit(1);
  }
  if (command === "demo") await applyDemoDefaults(proj);
  await useProjectBaseUrl(proj);
  if (command === "demo" && envString("WAYGRAPH_STEP") === undefined) setEnv("WAYGRAPH_STEP", "1");
  const durations = lastDurations(proj);
  // One environment (or one chosen with --base-url, or a demo): the flows play one after another. Several (a list, or a flow pinned
  // elsewhere): each environment, as it is free, claims the next flow it may play, so all of them work at once and none waits on a slow one.
  const forced = envFlag("WAYGRAPH_BASE_URL_FORCED");
  const pool = forced ? [] : urlsOf(envString("WAYGRAPH_BASE_URLS"));
  const several = !forced && command === "run" && (pool.length > 1 || flows.some((f) => f.pin));
  const plan = several ? planPool(flows.map((f) => ({ name: f.name, pin: f.pin, exclusive: f.exclusive, ms: durations.get(f.name) })), pool.length ? pool : urlsOf(envString("WAYGRAPH_BASE_URL"))) : undefined;
  const failed: string[] = [];
  const byName = new Map(flows.map((f) => [f.name, f]));
  let played = 0;
  const play = async (name: string, url: string | undefined) => {
    const flow = byName.get(name);
    if (!flow) return;
    console.error(`waygraph ${command}: [${++played}/${flows.length}] ${flow.name} (${flow.rel})${url ? ` on ${hostOf(url)}` : ""}`);
    const code = await runChainWith(proj, flow.name, url ? { WAYGRAPH_BASE_URL: url, WAYGRAPH_BASE_URL_FORCED: "1", WAYGRAPH_NODE: hostOf(url) } : {});
    if (code !== 0) failed.push(flow.name);
  };
  if (plan) {
    const claims = new Claims(plan);
    await Promise.all(
      plan.environments.map(async (url) => {
        for (let name = claims.next(url); name !== undefined; name = claims.next(url)) await play(name, url);
      }),
    );
    // What plays alone, alone: once everything else is done.
    for (const name of plan.alone) await play(name, plan.environments[0]);
  } else {
    for (const flow of flows) await play(flow.name, undefined);
  }
  console.error(`waygraph ${command}: ${flows.length - failed.length} of ${flows.length} flows with ${label} passed${failed.length ? `; failed: ${failed.join(", ")}` : ""}`);
  process.exitCode = failed.length ? 1 : 0;
}
