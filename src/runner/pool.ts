// Spreading flows over the environments a project names (`baseUrl: [a, b, …]`): which environment plays which flows, and in what order.
// Pure: the caller runs each environment's list (one flow at a time on an environment), so an environment never runs two flows at once.

/** A flow as the plan sees it. */
export interface PoolFlow {
  name: string;
  /** The environment it is pinned to (`map({ baseUrl })`); it runs only there. */
  pin?: string | undefined;
  /** Alone on its environment (`exclusive`): with a pin, the environment is reserved for pinned flows. */
  exclusive?: boolean | undefined;
  /** How long it took last time, ms: balances the load; unknown counts as the average. */
  ms?: number | undefined;
}

/** What one environment plays, in order. */
export interface PoolSlot {
  url: string;
  flows: string[];
  /** Only pinned flows were given to it: a pinned flow that runs alone is on it. */
  reserved: boolean;
}

/**
 * Each environment's flows. Pinned flows go to their environment (one the list doesn't name is added after it: a dedicated environment).
 * The rest go to the least loaded environment that isn't reserved by an exclusive pinned flow, earlier ones first on a tie. On an
 * environment, shared flows play first and exclusive ones last. When every environment is reserved, the rest are spread over all of them.
 */
export function planPool(flows: readonly PoolFlow[], urls: readonly string[]): PoolSlot[] {
  const environments = [...new Set([...urls, ...flows.flatMap((f) => (f.pin ? [f.pin] : []))])];
  if (environments.length === 0) return [];
  const known = flows.flatMap((f) => (f.ms !== undefined ? [f.ms] : []));
  const average = known.length ? known.reduce((a, b) => a + b, 0) / known.length : 1;
  const weight = (f: PoolFlow) => f.ms ?? average;
  const slots = environments.map((url) => ({ url, shared: [] as PoolFlow[], alone: [] as PoolFlow[], load: 0, reserved: flows.some((f) => f.pin === url && f.exclusive === true) }));
  const slotOf = (url: string) => slots.find((s) => s.url === url) as (typeof slots)[number];
  for (const f of flows) {
    if (!f.pin) continue;
    const slot = slotOf(f.pin);
    (f.exclusive ? slot.alone : slot.shared).push(f);
    slot.load += weight(f);
  }
  const open = slots.filter((s) => !s.reserved);
  const candidates = open.length ? open : slots;
  for (const f of flows) {
    if (f.pin) continue;
    const slot = candidates.reduce((best, s) => (s.load < best.load ? s : best));
    (f.exclusive ? slot.alone : slot.shared).push(f);
    slot.load += weight(f);
  }
  return slots.map((s) => ({ url: s.url, flows: [...s.shared, ...s.alone].map((f) => f.name), reserved: s.reserved }));
}
