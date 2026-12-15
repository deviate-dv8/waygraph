import { defineConfig } from "waygraph";

export default defineConfig({
  labels: ["setup", { name: "checkout", after: "setup" }, "checkout/guest", "checkout/member", { name: "reports", after: "checkout" }],
  playwright: { workers: 4 },
});
