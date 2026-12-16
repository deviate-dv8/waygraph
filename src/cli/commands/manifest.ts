import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { buildManifest } from "../../manifest/manifest.js";
import { configAsJson, configFileOf, loadWaygraphConfig, resolveBaseUrl, resolveBaseUrls } from "../../runtime/waygraph-config.js";
import { normalizeLabels } from "../../manifest/labels.js";
import { chooseSet } from "../../manifest/regression.js";
import { existsSync } from "node:fs";
import { envMode } from "../../runtime/env-file.js";
import { parseCommand } from "../args.js";
import { envString } from "../../engine/env.js";

/** `waygraph manifest [project] [--out <file>]`: every Block, Flow and Checkpoint of the project, as JSON. */
export async function manifestCase(args: string[]): Promise<void> {
  const { values, positionals: positional } = parseCommand("manifest", { out: { type: "string", help: "Write to this file" } }, args.slice(1));
  const out = values.out;
  const proj = resolve(positional[0] ?? process.cwd());
  const file = configFileOf(proj);
  const loaded = await loadWaygraphConfig(proj);
  const config = file ? { file, values: configAsJson(loaded) } : undefined;
  const manifest = await buildManifest(proj, { baseUrl: await resolveBaseUrl(proj), config, labels: normalizeLabels(loaded?.labels), labelSpecs: loaded?.labels, regression: chooseSet(loaded?.labels), regressions: ((set) => (set ? { default: set } : undefined))(chooseSet(loaded?.labels)), baseUrls: await resolveBaseUrls(proj), ...(await envInfo(proj)) });
  const json = JSON.stringify(manifest, null, 2) + "\n";
  if (!out) {
    process.stdout.write(json);
    return;
  }
  const target = resolve(proj, out);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, json);
  console.error(`waygraph manifest: ${manifest.blocks.length} Block(s), ${manifest.flows.length} flow(s) -> ${target}`);
}

/** Where the base URL came from and which .env files the mode reads, for the manifest's project card. */
async function envInfo(proj: string): Promise<{ baseUrlFrom?: string; env: { mode: string; files: string[] } }> {
  const mode = envMode();
  const files = [".env", ".env.local", `.env.${mode}`, `.env.${mode}.local`].filter((name) => existsSync(resolve(proj, name)));
  const loaded = await loadWaygraphConfig(proj);
  const from = envString("WAYGRAPH_BASE_URL") ? "WAYGRAPH_BASE_URL" : loaded?.baseUrl ? "the config" : undefined;
  return { ...(from ? { baseUrlFrom: from } : {}), env: { mode, files } };
}
