// Which flows wait for which, from the config's label `after`s: a flow waits for every other flow carrying a label that one of its
// labels waits on (`checkout` takes `checkout/guest`). Flows that wait for nothing and for each other play in parallel.
import { labelCovers } from "../manifest/labels.js";

/** A flow as the order sees it: a key (`rel#export`) and the labels it carries. */
export interface Orderable {
  key: string;
  labels: readonly string[];
}

/** For each flow that waits, the keys of the flows it waits for. `deps`: each declared label and what it waits on (`labelDeps`). */
export function flowWaits(flows: readonly Orderable[], deps: Readonly<Record<string, readonly string[]>>): Map<string, string[]> {
  const waits = new Map<string, string[]>();
  for (const flow of flows) {
    const labels = [...new Set(flow.labels.flatMap((label) => deps[label] ?? []))];
    const before = flows.filter((other) => other.key !== flow.key && other.labels.some((own) => labels.some((wanted) => labelCovers(wanted, own))));
    if (before.length) waits.set(flow.key, before.map((other) => other.key));
  }
  return waits;
}

/** How far down the waits a flow sits: 0 for a flow that waits for nothing, else one past the deepest flow it waits for. A loop is cut where it closes. */
export function flowRanks(flows: readonly Orderable[], waits: ReadonlyMap<string, readonly string[]>): Map<string, number> {
  const ranks = new Map<string, number>();
  const rank = (key: string, trail: readonly string[]): number => {
    const known = ranks.get(key);
    if (known !== undefined) return known;
    const next = (waits.get(key) ?? []).filter((wait) => !trail.includes(wait));
    const at = next.length ? 1 + Math.max(...next.map((wait) => rank(wait, [...trail, key]))) : 0;
    ranks.set(key, at);
    return at;
  };
  for (const flow of flows) rank(flow.key, []);
  return ranks;
}
