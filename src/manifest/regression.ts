// The full run's filter: which flows `waygraph test` plays, by the labels they carry. Every flow runs unless a label says
// `regression: false` (a flow with it is left out of the full run: it needs something a shared environment can't promise), or
// one run says otherwise: `--include` keeps only flows with one of its labels, then `--exclude` drops flows with one of its.
import { labelCovers, type LabelsConfig } from "./labels.js";

/** One run's filter. `include`: only flows carrying one of them (or one beneath it: `checkout` takes `checkout/guest`); `exclude`: not those (it wins). */
export interface RegressionSet<Label extends string = string> {
  include?: readonly NoInfer<Label>[];
  exclude?: readonly NoInfer<Label>[];
}

/** What one run's `--include` / `--exclude` say: they replace the labels' own. */
export interface AdHoc {
  include?: readonly string[] | undefined;
  exclude?: readonly string[] | undefined;
}

/** The labels the config leaves out of the full run (`{ name, regression: false }`). */
export function leftOutLabels(labels: LabelsConfig | undefined): string[] {
  return (labels ?? []).flatMap((label) => (typeof label !== "string" && label.regression === false ? [label.name] : []));
}

/** The filter a run uses: the labels that leave flows out, with `--include` / `--exclude` over them. Undefined when nothing filters. */
export function chooseSet(labels: LabelsConfig | undefined, adhoc: AdHoc = {}): RegressionSet | undefined {
  const own = leftOutLabels(labels);
  if (!own.length && !adhoc.include?.length && !adhoc.exclude?.length) return undefined;
  const exclude = adhoc.exclude?.length ? adhoc.exclude : own;
  return { ...(adhoc.include?.length ? { include: adhoc.include } : {}), ...(exclude.length ? { exclude } : {}) };
}

/** Why a flow carrying `own` labels isn't in the run, or undefined when it is. */
export function leftOutOf(set: RegressionSet | undefined, own: readonly string[]): string | undefined {
  if (!set) return undefined;
  const hit = own.filter((label) => set.exclude?.some((out) => labelCovers(out, label)));
  if (hit.length) return hit.join(", ");
  if (set.include?.length && !own.some((label) => set.include?.some((keep) => labelCovers(keep, label)))) return `not in ${set.include.join(", ")}`;
  return undefined;
}
