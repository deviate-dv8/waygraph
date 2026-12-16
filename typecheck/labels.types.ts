import { defineConfig, Engine } from "../src/index.js";

// The config's labels are the vocabulary: a flow's labels can only name them. A label leaves its flows out of the full run with `regression: false`.
const config = defineConfig({ labels: ["smoke", { name: "empty-db", regression: false }] });
const engine = new Engine(config);

export const ok = engine.map({ labels: ["smoke", "empty-db"] });

// @ts-expect-error: "smok" isn't a label of the config
export const typo = engine.map({ labels: ["smok"] });

// @ts-expect-error: only `false` leaves flows out; there is no true to write
export const notTrue = defineConfig({ labels: [{ name: "slow", regression: true }] });

// Without labels in the config, any string works as before.
export const free = new Engine().map({ labels: ["anything"] });

// A label that needs more is an object; its name types the same way.
const picked = new Engine(defineConfig({ labels: ["smoke", { name: "auth", flows: ["src/flows/auth/**"], description: "sign in" }] }));
export const pickedOk = picked.map({ labels: ["auth", "smoke"] });
// @ts-expect-error: not a label of the config
export const pickedTypo = picked.map({ labels: ["autth"] });

// A label's path is its place: `checkout/guest` is a kind of `checkout`. The names are plain strings, so each completes and a typo fails.
const tree = new Engine(
  defineConfig({
    labels: ["setup", "checkout", { name: "checkout/guest", regression: false }, { name: "reports", after: ["checkout", "setup"] }],
  }),
);
export const treeOk = tree.map({ labels: ["checkout/guest", "reports"] });
// @ts-expect-error: no such label under checkout
export const treeTypo = tree.map({ labels: ["checkout/gust"] });
// @ts-expect-error: `after` names labels of the config, a typo fails
export const afterTypo = defineConfig({ labels: ["setup", { name: "reports", after: "setpu" }] });
// @ts-expect-error: and so does a list of them
export const afterListTypo = defineConfig({ labels: ["setup", { name: "reports", after: ["setup", "setpu"] }] });
