import { defineConfig, Engine } from "../src/index.js";

// A list of environments types the flows' pins: a flow can only be pinned to one of them.
const config = defineConfig({ baseUrl: ["http://env-a:3000", "http://env-b:3000"] });
const engine = new Engine(config);

export const pinned = engine.map({ baseUrl: "http://env-b:3000" });
// @ts-expect-error: not one of the config's environments
export const typo = engine.map({ baseUrl: "http://env-z:3000" });

// One address works as it always did, and any string is accepted when the config names none.
export const single = new Engine(defineConfig({ baseUrl: "http://localhost:3000" })).map({ baseUrl: "http://localhost:3000" });
export const free = new Engine().map({ baseUrl: "http://anything:1" });
