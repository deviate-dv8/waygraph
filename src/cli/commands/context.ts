// `waygraph context`: the project in one short page for whoever is about to write a step: its pages with what you can do, read and
// expect on each, the accounts, the labels, and the flows it already has. Read it before writing a flow: most of what a one-off needs is
// already a page's Method (`waygraph run --steps`), and a flow that already exists shouldn't be written again.
import { resolve } from "node:path";
import { buildManifest } from "../../manifest/manifest.js";
import type { ManifestPageEntry } from "../../manifest/pages.js";
import { normalizeLabels } from "../../manifest/labels.js";
import { loadWaygraphConfig, resolveBaseUrl } from "../../runtime/waygraph-config.js";
import { parseCommand } from "../args.js";

const entryOf = (e: ManifestPageEntry) => (e.params?.length ? `${e.key}(${e.params.join(", ")})` : e.key);

export async function contextCase(args: string[]): Promise<void> {
  const { positionals } = parseCommand("context", {}, args.slice(1));
  const proj = resolve(positionals[0] ?? process.cwd());
  const loaded = await loadWaygraphConfig(proj);
  const m = await buildManifest(proj, { baseUrl: await resolveBaseUrl(proj), labels: normalizeLabels(loaded?.labels), labelSpecs: loaded?.labels });
  const reads = new Map(m.readBlocks.map((r) => [r.name, Object.keys(r.fields ?? {})]));
  const out: string[] = [];
  out.push(`${m.project.name} (${m.project.baseUrl ?? "no baseUrl"})`);
  out.push("A one-off: waygraph run --steps \"Page, Page.do.method, Page.do.other(\\\"arg\\\")\" [--as <account>] [--mem-stub]. A keeper: a flow in src/flows/<page>/ (waygraph gen flow).");
  if (m.accounts.length) out.push("", `accounts (--as, map({ as })): ${m.accounts.join(", ")}`);
  out.push("", "pages (open with the name; steps are Page.do.<move>):");
  for (const p of m.pages.filter((x) => !x.bare)) {
    const where = (p.checkpoint && m.pageUrls[p.checkpoint]?.[0]) ?? (p.opensBy === "click" ? "(reached by a click)" : "");
    out.push(`  ${p.exportName}  ${where}`.trimEnd());
    if (p.do.length) out.push(`    do: ${p.do.map(entryOf).join(", ")}`);
    const fields = p.read ? (reads.get(p.read) ?? []) : [];
    if (fields.length) out.push(`    read: ${fields.join(", ")}`);
    if (p.expects.length) out.push(`    expects: ${p.expects.map(entryOf).join(", ")}`);
    if (p.links.length) out.push(`    links: ${p.links.map((l) => l.key).join(", ")}`);
  }
  const labels = m.labelList.map((l) => `${l.name} (${l.count})`);
  if (labels.length) out.push("", `labels: ${labels.join(", ")}`);
  out.push("", `flows (${m.flows.length}): reuse or extend one before writing another:`);
  for (const f of m.flows) {
    out.push(`  ${f.exportName}  ${f.title ?? ""}  [${f.labels.join(", ")}]  ${f.steps.length} steps: ${f.steps.slice(0, 6).join(" > ")}${f.steps.length > 6 ? " > …" : ""}`.replace(/ {2,}\[\]/, ""));
  }
  console.log(out.join("\n"));
}
