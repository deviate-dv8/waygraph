import { test } from "node:test";
import assert from "node:assert/strict";
import { overlayHides, setFlowOverlay } from "../../src/demo/overlay/hidden.js";
import { Engine } from "../../src/index.js";

test("a flow's overlay setting wins over the config's, and says nothing when it has none", () => {
  process.env["WAYGRAPH_OVERLAY_HIDE"] = "calls,todos";
  try {
    assert.equal(overlayHides("calls"), true);
    setFlowOverlay({ calls: true });
    assert.equal(overlayHides("calls"), false, "the flow shows what the config hides");
    assert.equal(overlayHides("todos"), true, "a part the flow doesn't mention stays as the config says");
    setFlowOverlay({ panel: false });
    assert.equal(overlayHides("panel"), true, "the flow hides what the config shows");
    setFlowOverlay(undefined);
    assert.equal(overlayHides("calls"), true, "no setting: the config's again");
  } finally {
    delete process.env["WAYGRAPH_OVERLAY_HIDE"];
    setFlowOverlay(undefined);
  }
});

test("map({ overlay }) is on the flow", async () => {
  const { checkpoint, defineNavBlock } = await import("../../src/index.js");
  const flow = new Engine().map({ overlay: { calls: false } }).gotoPage(defineNavBlock({ name: "n", checkpoint: checkpoint("P"), url: "data:text/html,x" }));
  assert.deepEqual(flow.overlay, { calls: false });
});
