import { test } from "node:test";
import assert from "node:assert/strict";
import { planPool } from "../../src/runner/pool.js";

const A = "http://a", B = "http://b", C = "http://c";

test("unpinned flows spread over the environments, earlier ones first on a tie", () => {
  const slots = planPool(["f1", "f2", "f3", "f4", "f5"].map((name) => ({ name })), [A, B, C]);
  assert.deepEqual(slots.map((s) => s.flows), [["f1", "f4"], ["f2", "f5"], ["f3"]]);
});

test("the load is balanced by how long each took last time", () => {
  const slots = planPool([{ name: "slow", ms: 100 }, { name: "x", ms: 10 }, { name: "y", ms: 10 }, { name: "z", ms: 10 }], [A, B]);
  assert.deepEqual(slots.map((s) => s.flows), [["slow"], ["x", "y", "z"]]);
});

test("a pinned flow runs only on its environment", () => {
  const slots = planPool([{ name: "empty-db", pin: C }, { name: "a" }, { name: "b" }, { name: "c" }], [A, B, C]);
  assert.deepEqual(slots.find((s) => s.url === C)?.flows.includes("empty-db"), true);
  assert.equal(slots.filter((s) => s.flows.includes("empty-db")).length, 1);
});

test("an exclusive pinned flow reserves its environment: only pinned flows go there, alone and last", () => {
  const slots = planPool([{ name: "wipes-db", pin: C, exclusive: true }, { name: "seeds-db", pin: C }, { name: "a" }, { name: "b" }, { name: "c" }], [A, B, C]);
  assert.deepEqual(slots.find((s) => s.url === C), { url: C, flows: ["seeds-db", "wipes-db"], reserved: true });
  assert.deepEqual(slots.filter((s) => s.url !== C).flatMap((s) => s.flows).sort(), ["a", "b", "c"]);
});

test("a pin that shares: other flows go there too", () => {
  const slots = planPool([{ name: "pinned", pin: C }, { name: "a" }, { name: "b" }, { name: "c" }], [A, B, C]);
  assert.equal(slots.find((s) => s.url === C)?.reserved, false);
  assert.deepEqual(slots.flatMap((s) => s.flows).sort(), ["a", "b", "c", "pinned"]);
});

test("a pin to an environment the list doesn't name adds it", () => {
  const slots = planPool([{ name: "dedicated", pin: "http://elsewhere", exclusive: true }, { name: "a" }], [A]);
  assert.deepEqual(slots.map((s) => [s.url, s.flows]), [[A, ["a"]], ["http://elsewhere", ["dedicated"]]]);
});

test("when every environment is reserved, the rest are spread over all of them", () => {
  const slots = planPool([{ name: "w1", pin: A, exclusive: true }, { name: "w2", pin: B, exclusive: true }, { name: "x" }], [A, B]);
  assert.deepEqual(slots.flatMap((s) => s.flows).sort(), ["w1", "w2", "x"]);
});

test("no environment, no plan", () => {
  assert.deepEqual(planPool([{ name: "a" }], []), []);
});
