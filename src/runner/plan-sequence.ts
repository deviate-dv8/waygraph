// What `waygraph test` will do, worked out before it runs: which flows each lane (an environment's worker) plays and when,
// with how long each took last time. A flow that waits for others (a label's `after`) starts once they have ended; a lane that is
// free takes the next flow whose turn has come, the longest first; what plays alone plays last. The same picture is drawn
// afterwards from what happened (Studio's Sequence).

/** A flow as the planner sees it. */
export interface PlanFlow {
  key: string;
  /** How long it took last time (ms); unknown counts as the average. */
  ms?: number | undefined;
  /** The environment it is pinned to; it plays only there. */
  pin?: string | undefined;
  exclusive?: boolean | undefined;
  /** The keys of the flows it waits for. */
  waits: readonly string[];
  /** How far down the waits it sits (0: waits for nothing). */
  rank: number;
}

/** One flow on a lane: when it starts and ends (ms from the start of the run), and how long it waited for what it follows. */
export interface Slot {
  key: string;
  start: number;
  end: number;
  /** Idle time before it on this lane because of what it waited for. */
  waited: number;
}

export interface Lane {
  /** The environment (a URL), or a worker of the only one. */
  name: string;
  environment: string;
  slots: Slot[];
}

export interface Sequence {
  lanes: Lane[];
  /** When the last flow ends. */
  wall: number;
  /** All the flows' times added up: what one lane would take. */
  total: number;
  /** Flows that can't be ordered: they wait for each other. */
  stuck: string[];
}

/** Lays `flows` over `lanes` (each an environment and a worker). `fallback`: what a flow with no known time is given. */
export function planSequence(flows: readonly PlanFlow[], lanes: readonly { name: string; environment: string }[], fallback = 1000): Sequence {
  const known = flows.flatMap((f) => (f.ms !== undefined ? [f.ms] : []));
  const average = known.length ? Math.round(known.reduce((a, b) => a + b, 0) / known.length) : fallback;
  const cost = (f: PlanFlow) => f.ms ?? average;
  const placed = lanes.map((l) => ({ ...l, slots: [] as Slot[], free: 0 }));
  const ended = new Map<string, number>();
  const byKey = new Map(flows.map((f) => [f.key, f]));
  const known_ = (key: string) => byKey.has(key);
  // What plays alone, with nothing else, comes after everything: an environment's own exclusive flows and the unpinned ones.
  const together = flows.filter((f) => !f.exclusive);
  const alone = flows.filter((f) => f.exclusive);
  const place = (pool: readonly PlanFlow[], after: number) => {
    const left = new Set(pool.map((f) => f.key));
    while (left.size) {
      let best: { f: PlanFlow; lane: (typeof placed)[number]; start: number } | undefined;
      for (const f of pool) {
        if (!left.has(f.key)) continue;
        const waits = f.waits.filter(known_);
        if (waits.some((w) => !ended.has(w))) continue;
        const ready = Math.max(after, ...waits.map((w) => ended.get(w) ?? 0), 0);
        for (const lane of placed) {
          if (f.pin !== undefined && lane.environment !== f.pin) continue;
          const start = Math.max(lane.free, ready);
          const better = !best || start < best.start || (start === best.start && (f.rank < best.f.rank || (f.rank === best.f.rank && cost(f) > cost(best.f))));
          if (better) best = { f, lane, start };
        }
      }
      if (!best) break;
      const { f, lane, start } = best;
      lane.slots.push({ key: f.key, start, end: start + cost(f), waited: start - lane.free });
      lane.free = start + cost(f);
      ended.set(f.key, lane.free);
      left.delete(f.key);
    }
    return left;
  };
  const stuck = [...place(together, 0)];
  const wall = Math.max(0, ...placed.map((l) => l.free));
  // Alone: one at a time, on the first lane of each environment (pinned) or the first lane of all, after everything else.
  let after = wall;
  for (const f of alone) {
    const lane = (f.pin !== undefined ? placed.find((l) => l.environment === f.pin) : undefined) ?? placed[0];
    if (!lane) continue;
    const start = Math.max(after, ...f.waits.filter(known_).map((w) => ended.get(w) ?? 0));
    lane.slots.push({ key: f.key, start, end: start + cost(f), waited: start - lane.free });
    lane.free = start + cost(f);
    after = lane.free;
    ended.set(f.key, after);
  }
  return {
    lanes: placed.map(({ name, environment, slots }) => ({ name, environment, slots })),
    wall: Math.max(wall, after),
    total: flows.reduce((sum, f) => sum + cost(f), 0),
    stuck,
  };
}
