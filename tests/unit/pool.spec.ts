import { test } from "node:test";
import assert from "node:assert/strict";
import { Claims, planPool } from "../../src/runner/pool.js";

const A = "http://a", B = "http://b", C = "http://c";
const flows = (...names: string[]) => names.map((name) => ({ name }));

/** The environments claim in turn, as they would when each is free again: what each one got. */
function drain(plan: ReturnType<typeof planPool>, turns: string[]): Record<string, string[]> {
  const claims = new Claims(plan);
  const got: Record<string, string[]> = Object.fromEntries(plan.environments.map((e) => [e, []]));
  for (const env of turns) {
    const flow = claims.next(env);
    if (flow !== undefined) got[env]?.push(flow);
  }
  return got;
}

test("a free environment claims the next flow: a fast one takes more", () => {
  const plan = planPool(flows("f1", "f2", "f3", "f4", "f5", "f6"), [A, B, C]);
  // A and B are free again twice before C finishes its first: they take two flows more each.
  assert.deepEqual(drain(plan, [A, B, C, A, B, A, B, C]), { [A]: ["f1", "f4", "f6"], [B]: ["f2", "f5"], [C]: ["f3"] });
});

test("the longest flows are claimed first", () => {
  const plan = planPool([{ name: "x", ms: 10 }, { name: "slow", ms: 100 }, { name: "y", ms: 10 }], [A, B]);
  assert.deepEqual(plan.order.get(A), ["slow", "x", "y"]);
});

test("a flow is played once: the second environment to ask does not get it", () => {
  const claims = new Claims(planPool(flows("only"), [A, B]));
  assert.equal(claims.claim(A, "only"), true);
  assert.equal(claims.claim(B, "only"), false);
  assert.equal(claims.next(B), undefined);
});

test("a pinned flow may be claimed only by its environment", () => {
  const plan = planPool([{ name: "pinned", pin: C }, { name: "a" }], [A, B, C]);
  const claims = new Claims(plan);
  assert.equal(claims.claim(A, "pinned"), false);
  assert.equal(claims.claim(C, "pinned"), true);
});

test("an exclusive pinned flow reserves its environment: only pinned flows there, the exclusive ones last", () => {
  const plan = planPool([{ name: "wipes", pin: C, exclusive: true }, { name: "seeds", pin: C }, { name: "a" }, { name: "b" }], [A, B, C]);
  assert.deepEqual([...plan.reserved], [C]);
  assert.deepEqual(plan.order.get(C), ["seeds", "wipes"]);
  assert.deepEqual(plan.order.get(A), ["a", "b"]);
});

test("a pin that shares: the environment takes the rest too, after its pinned flows", () => {
  const plan = planPool([{ name: "pinned", pin: C }, { name: "a" }, { name: "b" }], [A, B, C]);
  assert.equal(plan.reserved.size, 0);
  assert.deepEqual(plan.order.get(C), ["pinned", "a", "b"]);
});

test("a pin to an environment the list doesn't name adds it", () => {
  const plan = planPool([{ name: "dedicated", pin: "http://elsewhere", exclusive: true }, { name: "a" }], [A]);
  assert.deepEqual(plan.environments, [A, "http://elsewhere"]);
  assert.deepEqual(plan.order.get("http://elsewhere"), ["dedicated"]);
  assert.deepEqual(plan.order.get(A), ["a"]);
});

test("when every environment is reserved, the rest may play anywhere", () => {
  const plan = planPool([{ name: "w1", pin: A, exclusive: true }, { name: "w2", pin: B, exclusive: true }, { name: "x" }], [A, B]);
  assert.deepEqual(plan.order.get(A), ["x", "w1"]);
  assert.deepEqual(plan.order.get(B), ["x", "w2"]);
});

test("an unpinned exclusive flow plays alone at the end, not in the claims", () => {
  const plan = planPool([{ name: "alone", exclusive: true }, { name: "a" }], [A, B]);
  assert.deepEqual(plan.alone, ["alone"]);
  assert.deepEqual(plan.order.get(A), ["a"]);
});

test("no environment, nothing may play", () => {
  assert.deepEqual(planPool(flows("a"), []).environments, []);
});

test("a flow that follows others is claimed after them, the longest of each rank first", () => {
  const plan = planPool(
    [
      { name: "report", rank: 2, ms: 9000 },
      { name: "guest", rank: 1, ms: 100 },
      { name: "member", rank: 1, ms: 500 },
      { name: "setup", rank: 0, ms: 50 },
      { name: "free", ms: 10 },
    ],
    [A, B],
  );
  assert.deepEqual(plan.order.get(A), ["setup", "free", "member", "guest", "report"]);
});

test("a pinned flow is ordered by rank with the rest, and an exclusive one still goes last", () => {
  const plan = planPool([{ name: "late", rank: 1, pin: A }, { name: "early", rank: 0, pin: A }, { name: "alone", pin: A, exclusive: true }, { name: "spread", rank: 0 }], [A, B]);
  assert.deepEqual(plan.order.get(A)!.at(-1), "alone");
  assert.ok(plan.order.get(A)!.indexOf("early") < plan.order.get(A)!.indexOf("late"));
});
