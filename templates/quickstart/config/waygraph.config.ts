import { Engine, defineConfig, kokoroVoice } from "waygraph";

const config = defineConfig({
  baseUrl: "https://www.saucedemo.com",
  // A recorded demo (--video) speaks its captions, slides and steps; `waygraph install` sets the voice up.
  demo: { voice: { speaker: kokoroVoice(), steps: true } },
  // Every label a flow may carry (map({ labels })): a typo in a flow or in regression is a type error.
  // waygraph test --label auth runs a group on its own. A "/" puts a label under another (api/hybrid is an api flow: --label api plays it),
  // and `after` makes a label's flows wait: the checkout flows start once the smoke flows have ended and passed.
  labels: ["auth", "cart", "smoke", "showcase", "api", "api/hybrid", "panes", "seeded", { name: "checkout", after: "smoke", flows: ["src/flows/checkout/**"], description: "placing an order" }],
  // The full run plays every flow, labelled or not, except the flows labelled with `exclude` (waygraph test --label seeded runs them, --all everything).
  regression: {
    default: { exclude: ["seeded"] },
    smoke: { include: ["smoke"] },   // waygraph test --regression smoke
  },
  playwright: {
    workers: 1,
    fullyParallel: false,
    timeout: 30_000,
    use: {
      headless: true,
      launchOptions: { args: ["--no-sandbox", "--disable-dev-shm-usage"] },
    },
  },
});

export default config;
export const engine = new Engine(config);
