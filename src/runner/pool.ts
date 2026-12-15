// Spreading flows over the environments a project names (`baseUrl: [a, b, …]`). Who may play what is decided up front (a pinned flow
// only on its environment, a reserved environment only pinned flows); who plays it is decided as the run goes: an environment that
// is free claims the next flow it may play, so a slow flow never leaves the others idle. An environment plays one flow at a time.

/** A flow as the plan sees it. */
export interface PoolFlow {
  name: string;
  /** The environment it is pinned to (`map({ baseUrl })`); it runs only there. */
  pin?: string | undefined;
  /** Alone (`exclusive`): with a pin, alone on its environment and the environment is reserved for pinned flows; without, alone in the whole pool. */
  exclusive?: boolean | undefined;
  /** How long it took last time, ms: the longest are claimed first; unknown counts as the average. */
  ms?: number | undefined;
  /** How far down the labels' `after`s it sits (0: waits for nothing): flows of a lower rank are claimed first. */
  rank?: number | undefined;
}

/** What each environment may play, in the order it claims them, and what plays alone at the end. */
export interface PoolPlan {
  environments: string[];
  /** Flow names an environment may claim, first to last. */
  order: Map<string, string[]>;
  /** Environments kept for pinned flows (an exclusive pinned flow is there). */
  reserved: Set<string>;
  /** Flows with no pin that must play alone, after everything else, on the first environment. */
  alone: string[];
}

/**
 * Who may play what. Pinned flows may only play on their environment (one the list doesn't name is added after it: a dedicated
 * environment). An environment with an exclusive pinned flow is reserved: only pinned flows may play there, the exclusive ones last.
 * The rest may play anywhere that isn't reserved (anywhere, when all are), the longest first. Flows that are exclusive and pinned
 * nowhere play alone after all of it.
 */
export function planPool(flows: readonly PoolFlow[], urls: readonly string[]): PoolPlan {
  const environments = [...new Set([...urls, ...flows.flatMap((f) => (f.pin ? [f.pin] : []))])];
  const reserved = new Set(environments.filter((url) => flows.some((f) => f.pin === url && f.exclusive === true)));
  const known = flows.flatMap((f) => (f.ms !== undefined ? [f.ms] : []));
  const average = known.length ? known.reduce((a, b) => a + b, 0) / known.length : 1;
  const longestFirst = (list: readonly PoolFlow[]) => list.map((f, i) => ({ f, i })).sort((a, b) => (a.f.rank ?? 0) - (b.f.rank ?? 0) || (b.f.ms ?? average) - (a.f.ms ?? average) || a.i - b.i).map(({ f }) => f);
  const spread = longestFirst(flows.filter((f) => !f.pin && !f.exclusive));
  const open = environments.filter((url) => !reserved.has(url));
  const order = new Map(
    environments.map((url) => {
      const mine = flows.filter((f) => f.pin === url);
      const mayTakeSpread = open.length === 0 || !reserved.has(url);
      return [url, [...longestFirst([...mine.filter((f) => !f.exclusive), ...(mayTakeSpread ? spread : [])]), ...mine.filter((f) => f.exclusive)].map((f) => f.name)];
    }),
  );
  return { environments, order, reserved, alone: flows.filter((f) => !f.pin && f.exclusive === true).map((f) => f.name) };
}

/** Who has claimed what: each flow is played once, by the first environment that asks for it and may play it. */
export class Claims {
  private readonly taken = new Set<string>();
  constructor(private readonly plan: PoolPlan) {}

  /** The next flow `environment` may play, now claimed by it; undefined when it has none left. */
  next(environment: string): string | undefined {
    const name = (this.plan.order.get(environment) ?? []).find((n) => !this.taken.has(n));
    if (name !== undefined) this.taken.add(name);
    return name;
  }

  /** Whether `environment` may play `name` and it's still free: claims it. */
  claim(environment: string, name: string): boolean {
    if (this.taken.has(name) || !(this.plan.order.get(environment) ?? []).includes(name)) return false;
    this.taken.add(name);
    return true;
  }
}
