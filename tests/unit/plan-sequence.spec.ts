import { test } from "node:test";
import assert from "node:assert/strict";
import { planSequence, type PlanFlow } from "../../src/runner/plan-sequence.js";

const flow = (key: string, ms: number, extra: Partial<PlanFlow> = {}): PlanFlow => ({ key, ms, waits: [], rank: 0, ...extra });
const lanes = (...envs: string[]) => envs.map((environment) => ({ name: environment, environment }));
const at = (seq: ReturnType<typeof planSequence>, key: string) => seq.lanes.flatMap((l) => l.slots).find((s) => s.key === key)!;

test("a free lane takes the longest flow first: the run is as long as the biggest share", () => {
  const seq = planSequence([flow("a", 3000), flow("b", 1000), flow("c", 1000)], lanes("x", "y"));
  assert.deepEqual(seq.lanes.map((l) => l.slots.map((s) => s.key)), [["a"], ["b", "c"]]);
  assert.equal(seq.wall, 3000);
  assert.equal(seq.total, 5000);
});

test("a flow that waits starts once what it follows has ended; siblings overlap", () => {
  const seq = planSequence(
    [flow("setup", 1000), flow("guest", 500, { waits: ["setup"], rank: 1 }), flow("member", 500, { waits: ["setup"], rank: 1 }), flow("report", 500, { waits: ["guest", "member"], rank: 2 })],
    lanes("x", "y"),
  );
  assert.equal(at(seq, "guest").start, 1000);
  assert.equal(at(seq, "member").start, 1000);
  assert.equal(at(seq, "report").start, 1500);
  assert.equal(seq.wall, 2000);
  // The lane that had nothing to do while setup played says it waited.
  assert.equal(at(seq, "member").waited, 1000);
});

test("a flow pinned to an environment plays only there, and what is exclusive plays last, alone", () => {
  const seq = planSequence([flow("pinned", 1000, { pin: "y" }), flow("free", 1000), flow("alone", 500, { exclusive: true })], lanes("x", "y"));
  assert.ok(seq.lanes.find((l) => l.environment === "y")!.slots.some((s) => s.key === "pinned"));
  assert.equal(at(seq, "alone").start, 1000);
});

test("flows that wait for each other are reported, not looped on", () => {
  const seq = planSequence([flow("a", 1, { waits: ["b"] }), flow("b", 1, { waits: ["a"] }), flow("c", 1)], lanes("x"));
  assert.deepEqual(seq.stuck.sort(), ["a", "b"]);
  assert.equal(at(seq, "c").start, 0);
});

test("a flow with no time from an earlier run counts as the average of the others", () => {
  const seq = planSequence([flow("a", 1000), { key: "new", waits: [], rank: 0 }], lanes("x"));
  assert.equal(at(seq, "new").end - at(seq, "new").start, 1000);
});
