import { Engine, Trait, checkpoint, defineMethodBlock, defineNavBlock } from "waygraph";
import { setTimeout as sleep } from "node:timers/promises";

const Page = checkpoint("Page");
const engine = new Engine();
// WAITS_SETUP=bad makes the setup flow fail, so the flows that follow it are not played.
const heading = process.env["WAITS_SETUP"] === "bad" ? "never" : "ok";
const open = (name: string, wanted = "ok") => defineNavBlock({ name, checkpoint: Page, url: "data:text/html,<h1>ok</h1>", verify: [Trait.text("h1", wanted)] });
const slow = defineMethodBlock({ name: "take-a-while", from: Page, to: Page, act: () => sleep(1200), verify: [] });

/** The first: the flows that follow wait until it ends. */
export const setupFlow = engine.map({ labels: ["setup"] }).gotoPage(open("open-setup", heading)).method(slow);
export const guestFlow = engine.map({ labels: ["checkout/guest"] }).gotoPage(open("open-guest"));
export const memberFlow = engine.map({ labels: ["checkout/member"] }).gotoPage(open("open-member"));
/** After both kinds of checkout, and so after setup. */
export const reportFlow = engine.map({ labels: ["reports"] }).gotoPage(open("open-report"));
/** No label: waits for nothing, plays at once. */
export const freeFlow = engine.map().gotoPage(open("open-free"));
