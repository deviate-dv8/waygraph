// A flow's labels, from the config's `labels`: each label names the flows it covers, by a glob over their files
// (`src/flows/auth/**`) or by a flow's export name (`loginFlow`).
import picomatch from "picomatch";
import { toPosix } from "./scan.js";

/** The config's labels: each one's patterns. */
export type Labels = Readonly<Record<string, readonly string[]>>;

/** Whether `pattern` names files (a path or a glob) rather than one flow by its export name. */
const isFilePattern = (pattern: string): boolean => /[/*?{[]/.test(pattern) || pattern.endsWith(".ts");

/** Whether `pattern` covers the flow exported as `exportName` from `file` (project-relative). */
function covers(pattern: string, file: string, exportName: string): boolean {
  return isFilePattern(pattern) ? picomatch.isMatch(toPosix(file), toPosix(pattern)) : pattern === exportName;
}

/** The labels of the flow exported as `exportName` from `file` (project-relative), in the config's order. */
export function labelsOf(labels: Labels | undefined, file: string, exportName: string): string[] {
  return Object.entries(labels ?? {})
    .filter(([, patterns]) => patterns.some((p) => covers(p, file, exportName)))
    .map(([label]) => label);
}

/** All of a flow's labels: the ones it names itself (`map({ labels })`), then the config's that cover it. */
export function flowLabels(own: readonly string[] | undefined, labels: Labels | undefined, file: string, exportName: string): string[] {
  return [...new Set([...(own ?? []), ...labelsOf(labels, file, exportName)])];
}

/** A label with more than its name: the flows it picks (globs over their files, or export names), and what it means. */
export interface LabelSpec<Label extends string = string> {
  name: Label;
  /** Flows this label puts its tag on, from the config: `"src/flows/auth/**"` or a flow's export name (`"logoutFlow"`). */
  flows?: readonly string[];
  /** What it means, in a line (shown by `waygraph info`). */
  description?: string;
  /** Labels whose flows play first: a flow with this label starts once every flow carrying one of these has finished (and passed). */
  after?: NoInfer<Label> | readonly NoInfer<Label>[];
  /** `false`: the full run (`waygraph test`) leaves this label's flows out: they need what a shared environment can't promise (an empty database). `--label` and `--all` play them. */
  regression?: false;
}

/** The config's `labels` as written: names, and where a name needs more, a `{ name, … }` object. */
export type LabelsConfig<Label extends string = string> = readonly (Label | LabelSpec<Label>)[];

/** `a/b`'s parent is `a`: a label's path says where it sits, so `checkout/guest` is a kind of `checkout`. */
export const parentOf = (label: string): string | undefined => (label.includes("/") ? label.slice(0, label.lastIndexOf("/")) : undefined);

/** Whether choosing `chosen` (`--label`, a regression set) takes a flow carrying `label`: that label, or one beneath it. */
export const labelCovers = (chosen: string, label: string): boolean => label === chosen || label.startsWith(`${chosen}/`);

/** `labels` as names with the flows they pick (none for a plain name: the flows carry it themselves). */
export function normalizeLabels(labels: LabelsConfig | undefined): Labels {
  return Object.fromEntries((labels ?? []).map((label) => (typeof label === "string" ? [label, []] : [label.name, label.flows ?? []])));
}

/** Each label's description, where it has one. */
export function labelDescriptions(labels: LabelsConfig | undefined): Record<string, string> {
  return Object.fromEntries((labels ?? []).flatMap((label) => (typeof label !== "string" && label.description ? [[label.name, label.description]] : [])));
}

/** The declared labels that no flow carries (its own `map({ labels })`, or a config pattern covering it): a typo, or flows that moved. */
export function emptyLabels(labels: Labels | undefined, flows: readonly { labels: readonly string[] }[]): string[] {
  return Object.keys(labels ?? {}).filter((label) => !flows.some((f) => f.labels.some((own) => labelCovers(label, own))));
}

/** What each declared label waits on, its own `after` and its ancestors' (`checkout/guest` waits on what `checkout` waits on). */
export function labelDeps(labels: LabelsConfig | undefined): Record<string, string[]> {
  const own = new Map((labels ?? []).map((label) => (typeof label === "string" ? [label, []] : [label.name, label.after === undefined ? [] : [label.after].flat()])) as [string, string[]][]);
  const deps: Record<string, string[]> = {};
  for (const name of own.keys()) {
    const chain: string[] = [];
    for (let at: string | undefined = name; at !== undefined; at = parentOf(at)) chain.push(at);
    deps[name] = [...new Set(chain.flatMap((label) => own.get(label) ?? []))];
  }
  return deps;
}

/** A loop in the labels' `after` ("a -> b -> a"), or undefined when they can all be ordered. A label waiting on its own parent is one. */
export function dependencyCycle(deps: Readonly<Record<string, readonly string[]>>): string[] | undefined {
  const done = new Set<string>();
  const walk = (label: string, trail: string[]): string[] | undefined => {
    if (trail.includes(label)) return [...trail.slice(trail.indexOf(label)), label];
    if (done.has(label)) return undefined;
    for (const next of deps[label] ?? []) {
      const loop = walk(next, [...trail, label]);
      if (loop) return loop;
    }
    done.add(label);
    return undefined;
  };
  for (const label of Object.keys(deps)) {
    const loop = walk(label, []);
    if (loop) return loop;
  }
  return undefined;
}

/** What is wrong with the labels' hierarchy: an `after` that names no label, and a `a/b` whose parent `a` isn't declared. */
export function labelProblems(labels: LabelsConfig | undefined): string[] {
  const names = new Set((labels ?? []).map((label) => (typeof label === "string" ? label : label.name)));
  const problems: string[] = [];
  for (const [label, waits] of Object.entries(labelDeps(labels))) {
    for (const wait of waits) {
      if (!names.has(wait)) problems.push(`${label} waits for ${wait}, which isn't a label`);
      else if (labelCovers(wait, label) || labelCovers(label, wait)) problems.push(`${label} waits for ${wait}, which holds it or sits beneath it`);
    }
    const parent = parentOf(label);
    if (parent !== undefined && !names.has(parent)) problems.push(`${label} sits under ${parent}, which isn't a label: declare it`);
  }
  const loop = dependencyCycle(labelDeps(labels));
  if (loop) problems.push(`labels wait on each other: ${loop.join(" -> ")}`);
  return [...new Set(problems)];
}
