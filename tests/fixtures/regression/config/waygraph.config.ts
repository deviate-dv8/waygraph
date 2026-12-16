import { defineConfig } from "waygraph";

export default defineConfig({
  labels: ["smoke", { name: "empty-db", regression: false }],
});
