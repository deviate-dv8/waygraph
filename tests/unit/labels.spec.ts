import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { dependencyCycle, emptyLabels, labelCovers, labelDeps, labelProblems, labelsOf, normalizeLabels, parentOf } from "../../src/manifest/labels.js";
import { flowRanks, flowWaits } from "../../src/runner/label-order.js";
import { chooseSet, leftOutOf } from "../../src/manifest/regression.js";

const labels = {
  auth: ["src/flows/auth/**", "logoutFlow"],
  smoke: ["loginFlow", "src/flows/checkout/checkout.flow.ts"],
  typo: ["src/flow/nowhere/**"],
};

describe("flow labels", () => {
  it("a label covers flows by a glob over their files, or by export name", () => {
    assert.deepEqual(labelsOf(labels, "src/flows/auth/login.flow.ts", "loginFlow"), ["auth", "smoke"]);
    assert.deepEqual(labelsOf(labels, "src/flows/account.flow.ts", "logoutFlow"), ["auth"]);
    assert.deepEqual(labelsOf(labels, "src/flows/checkout/checkout.flow.ts", "checkoutFlow"), ["smoke"]);
    assert.deepEqual(labelsOf(labels, "src/flows/cart.flow.ts", "cartFlow"), []);
    assert.deepEqual(labelsOf(undefined, "src/flows/cart.flow.ts", "cartFlow"), []);
  });

  it("names the labels that cover no flow", () => {
    const flows = [
      { labels: ["auth"] },
      { labels: ["smoke"] },
    ];
    assert.deepEqual(emptyLabels(labels, flows), ["typo"]);
  });

  it("takes names, and { name, flows } objects, as labels", () => {
    assert.deepEqual(normalizeLabels(["auth", "smoke"]), { auth: [], smoke: [] });
    assert.deepEqual(normalizeLabels(["smoke", { name: "auth", flows: ["src/flows/auth/**"] }, { name: "cart" }]), { smoke: [], auth: ["src/flows/auth/**"], cart: [] });
    assert.deepEqual(normalizeLabels(undefined), {});
  });
});


describe("label hierarchy", () => {
  it("a label's path is its place: checkout covers checkout/guest, not checkout-old", () => {
    assert.equal(parentOf("checkout/guest"), "checkout");
    assert.equal(parentOf("checkout"), undefined);
    assert.ok(labelCovers("checkout", "checkout/guest"));
    assert.ok(labelCovers("checkout", "checkout"));
    assert.ok(!labelCovers("checkout", "checkout-old"));
    assert.ok(!labelCovers("checkout/guest", "checkout"));
  });

  it("a regression set leaves out, and keeps, the labels beneath the ones it names", () => {
    assert.equal(leftOutOf({ exclude: ["checkout"] }, ["checkout/guest"]), "checkout/guest");
    assert.equal(leftOutOf({ include: ["checkout"] }, ["checkout/member"]), undefined);
    assert.equal(leftOutOf({ include: ["checkout/guest"] }, ["checkout"]), "not in checkout/guest");
    assert.deepEqual(chooseSet(["x", { name: "a", regression: false }]), { exclude: ["a"] });
    assert.equal(chooseSet(["x"]), undefined);
    // --include and --exclude say what this run plays, over the labels that leave flows out.
    assert.deepEqual(chooseSet([{ name: "a", regression: false }], { include: ["x"] }), { include: ["x"], exclude: ["a"] });
    assert.deepEqual(chooseSet([{ name: "a", regression: false }], { exclude: ["b"] }), { exclude: ["b"] });
  });

  it("a label waits for its own `after` and its ancestors'", () => {
    const deps = labelDeps(["setup", { name: "checkout", after: "setup" }, "checkout/guest", { name: "reports", after: ["checkout"] }]);
    assert.deepEqual(deps, { setup: [], checkout: ["setup"], "checkout/guest": ["setup"], reports: ["checkout"] });
  });

  it("names a loop, a wait for nothing, a missing parent, and a wait for oneself", () => {
    assert.deepEqual(dependencyCycle({ a: ["b"], b: ["c"], c: ["a"] }), ["a", "b", "c", "a"]);
    assert.equal(dependencyCycle({ a: ["b"], b: [] }), undefined);
    assert.deepEqual(labelProblems([{ name: "a", after: "b" }, { name: "b", after: "a" }]).at(-1), "labels wait on each other: a -> b -> a");
    assert.ok(labelProblems(["a", "b/c"]).some((p) => p.includes("b/c sits under b")));
    assert.ok(labelProblems([{ name: "a", after: "x" } as never]).some((p) => p.includes("which isn't a label")));
    assert.ok(labelProblems(["a", { name: "a/b", after: "a" }]).some((p) => p.includes("holds it or sits beneath it")));
    assert.deepEqual(labelProblems(["setup", { name: "checkout", after: "setup" }, "checkout/guest"]), []);
  });
});

describe("what flows wait for", () => {
  const flows = [
    { key: "setup", labels: ["setup"] },
    { key: "guest", labels: ["checkout/guest"] },
    { key: "member", labels: ["checkout/member"] },
    { key: "report", labels: ["reports"] },
    { key: "free", labels: [] },
  ];
  const deps = labelDeps(["setup", { name: "checkout", after: "setup" }, "checkout/guest", "checkout/member", { name: "reports", after: "checkout" }, "extra"]);

  it("a flow waits for every other flow carrying a label its labels wait on, children included", () => {
    const waits = flowWaits(flows, deps);
    assert.deepEqual(waits.get("guest"), ["setup"]);
    assert.deepEqual(waits.get("member"), ["setup"]);
    assert.deepEqual(waits.get("report"), ["guest", "member"]);
    assert.equal(waits.has("setup"), false);
    assert.equal(waits.has("free"), false);
  });

  it("ranks them: what waits for nothing first, siblings together", () => {
    const ranks = flowRanks(flows, flowWaits(flows, deps));
    assert.deepEqual([...ranks], [["setup", 0], ["guest", 1], ["member", 1], ["report", 2], ["free", 0]]);
  });

  it("a flow that carries the label it waits on doesn't wait for itself", () => {
    const both = [{ key: "a", labels: ["x", "y"] }, { key: "b", labels: ["y"] }];
    assert.deepEqual(flowWaits(both, { x: ["y"], y: [] }).get("a"), ["b"]);
  });

  it("a loop between flows is cut, not followed forever", () => {
    const loop = [{ key: "a", labels: ["x"] }, { key: "b", labels: ["y"] }];
    const ranks = flowRanks(loop, flowWaits(loop, { x: ["y"], y: ["x"] }));
    assert.equal(ranks.size, 2);
  });
});
