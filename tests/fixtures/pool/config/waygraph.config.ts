import { defineConfig } from "waygraph";

// The environments (clones of the app) come from the spec that starts them.
export default defineConfig({ baseUrl: process.env["POOL_URLS"]?.split(","), labels: ["pool"] });
