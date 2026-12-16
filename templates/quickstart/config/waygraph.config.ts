import { Engine, defineConfig, kokoroVoice } from "waygraph";

const config = defineConfig({
  baseUrl: "https://www.saucedemo.com",
  // A recorded demo (--video) speaks its captions, slides and steps; `waygraph install` sets the voice up.
  demo: { voice: { speaker: kokoroVoice(), steps: true } },
  // Every label a flow may carry (map({ labels })): a typo in a flow is a type error. waygraph test --label auth runs a group on its own.
  // A "/" puts a label under another (api/hybrid is an api flow: --label api plays it), `after` makes a label's flows wait (the checkout
  // flows start once the smoke flows have ended and passed), and `regression: false` leaves a label's flows out of the full run
  // (waygraph test --label seeded plays them, --all everything).
  labels: [
    "auth",
    "cart",
    "smoke",
    "showcase",
    "api",
    "api/hybrid",
    "panes",
    { name: "seeded", regression: false },
    { name: "checkout", after: "smoke", flows: ["src/flows/checkout/**"], description: "placing an order" },
  ],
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
