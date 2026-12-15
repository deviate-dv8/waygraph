// `waygraph test --plan`: what the run would do, without playing anything: each lane (an environment's worker) with the flows it
// plays and when, what waits for what, and what each flow needs before it can play.
import { cpus } from "node:os";
import { buildManifest, type ManifestFlow } from "../../manifest/manifest.js";
import { labelCovers, labelDeps, normalizeLabels } from "../../manifest/labels.js";
import { chooseSet, leftOutOf } from "../../manifest/regression.js";
import { lastDurations } from "../../runtime/run-log.js";
import { loadWaygraphConfig, resolveBaseUrls } from "../../runtime/waygraph-config.js";
import { flowRanks, flowWaits } from "../../runner/label-order.js";
import { planSequence, type Sequence } from "../../runner/plan-sequence.js";

/** What `waygraph test` was asked to pick, as the plan needs it. */
export interface PlanOptions {
  labels: string[];
  regression?: string | undefined;
  include: string[];
  exclude: string[];
  all: boolean;
  workers?: number | undefined;
  json: boolean;
}

/** One flow of the plan, and what it needs before it can play. */
export interface PlannedFlow {
  key: string;
  name: string;
  file: string;
  labels: string[];
  ms: number | null;
  /** The flows it waits for, by name, and why. */
  waits: string[];
  /** The account it signs in as (`as`), the preconditions it is given, the keys nobody supplies (it would be skipped). */
  account: string[];
  given: string[];
  needsData: string[];
  pin?: string;
  exclusive?: true;
  /** Why the full run leaves it out, when it does. */
  leftOut?: string;
}

export interface Plan extends Sequence {
  flows: PlannedFlow[];
  workers: number;
}

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

/** The plan for the project's flows. */
export async function planTest(proj: string, opts: PlanOptions): Promise<Plan> {
  const config = await loadWaygraphConfig(proj);
  const urls = await resolveBaseUrls(proj);
  const fullRun = opts.labels.length === 0 && !opts.all;
  const set = fullRun ? chooseSet(config?.regression, opts.regression, { include: opts.include, exclude: opts.exclude }) : undefined;
  const manifest = await buildManifest(proj, { labels: normalizeLabels(config?.labels), labelSpecs: config?.labels });
  const durations = lastDurations(proj);
  const picked = manifest.flows.filter((f) => opts.labels.length === 0 || f.labels.some((own) => opts.labels.some((l) => labelCovers(l, own))));
  const planned: PlannedFlow[] = picked.map((f) => toPlanned(f, durations.get(f.exportName), leftOutOf(set, f.labels)));
  const playing = planned.filter((f) => f.leftOut === undefined && f.needsData.length === 0);
  const items = playing.map((f) => ({ key: f.key, labels: f.labels }));
  const waits = flowWaits(items, labelDeps(config?.labels));
  const ranks = flowRanks(items, waits);
  const names = new Map(planned.map((f) => [f.key, f.name]));
  for (const f of planned) f.waits = (waits.get(f.key) ?? []).map((k) => names.get(k) ?? k);
  const environments = urls.length ? urls : ["the base URL"];
  const workers = environments.length > 1 ? 1 : (opts.workers ?? (typeof config?.playwright?.workers === "number" ? config.playwright.workers : Math.max(1, Math.floor(cpus().length / 2))));
  const lanes = environments.flatMap((environment) => Array.from({ length: workers }, (_, i) => ({ name: workers > 1 || environments.length === 1 ? `${environment}${workers > 1 ? ` · worker ${i + 1}` : ""}` : environment, environment })));
  const sequence = planSequence(
    playing.map((f) => ({ key: f.key, ms: f.ms ?? undefined, pin: f.pin, exclusive: f.exclusive, waits: waits.get(f.key) ?? [], rank: ranks.get(f.key) ?? 0 })),
    lanes,
  );
  return { ...sequence, flows: planned, workers };
}

function toPlanned(f: ManifestFlow, ms: number | undefined, leftOut: string | undefined): PlannedFlow {
  const accounts = [...new Set([...f.steps.filter((s) => s.startsWith("sign-in-as-")).map((s) => s.slice("sign-in-as-".length)), ...(f.panes ?? []).flatMap((p) => (p.as ? [p.as] : []))])];
  return {
    key: f.id,
    name: f.exportName,
    file: f.file,
    labels: f.labels,
    ms: ms ?? null,
    waits: [],
    account: accounts,
    given: f.given ?? [],
    needsData: f.inputs.filter((i) => !i.filled).map((i) => i.key),
    ...(f.baseUrl ? { pin: f.baseUrl } : {}),
    ...(f.exclusive ? { exclusive: true as const } : {}),
    ...(leftOut !== undefined ? { leftOut } : {}),
  };
}

/** Prints the plan: the lanes in time, then what waits, what is left out and what needs data. */
export async function printPlan(proj: string, opts: PlanOptions): Promise<void> {
  const plan = await planTest(proj, opts);
  if (opts.json) {
    console.log(JSON.stringify(plan, null, 2));
    return;
  }
  const byKey = new Map(plan.flows.map((f) => [f.key, f]));
  const playing = plan.lanes.reduce((n, l) => n + l.slots.length, 0);
  console.log(`waygraph test --plan: ${playing} of ${plan.flows.length} flows play, on ${plan.lanes.length} lane${plan.lanes.length === 1 ? "" : "s"}`);
  const known = plan.flows.filter((f) => f.ms !== null).length;
  if (known < playing) console.log(`  (${playing - known} flow${playing - known === 1 ? " has" : "s have"} no time from an earlier run: counted as the average)`);
  for (const lane of plan.lanes) {
    console.log(`\n${lane.name}`);
    for (const slot of lane.slots) {
      const f = byKey.get(slot.key)!;
      const notes = [f.waits.length ? `after ${f.waits.join(", ")}` : "", f.exclusive ? "alone" : "", f.account.length ? `as ${f.account.join(", ")}` : "", f.given.length ? `given ${f.given.join(", ")}` : ""].filter(Boolean);
      console.log(`  ${seconds(slot.start).padStart(7)} - ${seconds(slot.end).padEnd(7)} ${f.name}${slot.waited > 0 ? `  (idle ${seconds(slot.waited)} before)` : ""}${notes.length ? `  [${notes.join("; ")}]` : ""}`);
    }
  }
  console.log(`\nabout ${seconds(plan.wall)} in all; one lane would take ${seconds(plan.total)}${plan.wall > 0 ? ` (${(plan.total / plan.wall).toFixed(1)}x)` : ""}`);
  for (const f of plan.flows.filter((x) => x.leftOut !== undefined)) console.log(`left out: ${f.name} (${f.leftOut}): waygraph test --label … or --all plays it`);
  for (const f of plan.flows.filter((x) => x.needsData.length)) console.log(`needs data: ${f.name} needs ${f.needsData.join(", ")}: it would be skipped (register a mem stub, or give --data)`);
  for (const key of plan.stuck) console.log(`stuck: ${byKey.get(key)?.name ?? key} waits for flows that wait for it`);
}
