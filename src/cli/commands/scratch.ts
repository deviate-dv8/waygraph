// `waygraph scratch list | promote <name>`: the one-offs saved with `waygraph run --steps "…" --save <name>`, and the ones worth keeping
// as flows. Promoting asks for what a flow has to say about itself (title, description, labels): that is the line between a one-off and a flow.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { buildManifest } from "../../manifest/manifest.js";
import { normalizeLabels } from "../../manifest/labels.js";
import { loadWaygraphConfig, configFileOf } from "../../runtime/waygraph-config.js";
import { chainSegments, stepsSpec } from "../../runner/plan/spec.js";
import { parseCommand } from "../args.js";
import { dropScratch, listScratch, readScratch } from "../scratch.js";

const kebab = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, "$1-$2").replace(/[^A-Za-z0-9]+/g, "-").toLowerCase().replace(/^-|-$/g, "");
const camel = (s: string) => kebab(s).replace(/-([a-z0-9])/g, (_, c: string) => c.toUpperCase());
const importOf = (from: string, file: string) => {
  const rel = relative(dirname(from), file).replace(/\.ts$/, ".js");
  return rel.startsWith(".") ? rel : `./${rel}`;
};

export async function scratchCase(args: string[]): Promise<void> {
  const { values, positionals } = parseCommand(
    "scratch",
    {
      to: { type: "string", help: "Folder for the flow (default src/flows/<first page>/)" },
      title: { type: "string", help: "The flow's title (required to promote)" },
      description: { type: "string", help: "What it proves (required to promote)" },
      label: { type: "string", help: "Labels, comma separated" },
      project: { type: "string", help: "Project folder (default: here)" },
    },
    args.slice(1),
  );
  const [what, name] = positionals;
  const proj = resolve(values.project ?? process.cwd());
  if (what === "list" || what === undefined) {
    const saved = listScratch(proj);
    if (!saved.length) console.log("no saved one-offs: waygraph run --steps \"…\" --save <name>");
    for (const { name: n, scratch } of saved) console.log(`${n}${scratch.as ? ` (as ${scratch.as})` : ""}: ${scratch.steps}`);
    return;
  }
  if (what !== "promote" || !name) {
    console.error("waygraph scratch <list | promote <name> --title … --description … [--label a,b] [--to dir]>");
    process.exit(1);
  }
  if (!values.title || !values.description) {
    console.error("waygraph scratch promote: a flow says what it is: give --title and --description (and --label when it belongs to a group)");
    process.exit(1);
  }
  const scratch = readScratch(proj, name);
  const manifest = await buildManifest(proj, { labels: normalizeLabels((await loadWaygraphConfig(proj))?.labels) });
  const imports = new Map<string, string>();
  const steps: string[] = [];
  const target0 = chainSegments(stepsSpec(scratch.steps));
  const first = target0[0]?.ref.split(".")[0] ?? name;
  const folder = join(proj, values.to ?? join("src", "flows", kebab(first)));
  const file = join(folder, `${kebab(name)}.flow.ts`);
  if (existsSync(file)) {
    console.error(`waygraph scratch promote: ${relative(proj, file)} exists`);
    process.exit(1);
  }
  for (const seg of target0) {
    const [head = "", ...path] = seg.ref.split(".");
    const page = manifest.pages.find((p) => p.exportName === head);
    if (!page) {
      console.error(`waygraph scratch promote: "${seg.ref}" isn't a page or one of its steps: only a one-off of pages can become a flow`);
      process.exit(1);
    }
    imports.set(head, importOf(file, join(proj, page.file)));
    const call = `${seg.ref}${seg.payload !== undefined ? `(${seg.payload})` : ""}`;
    steps.push(path.length === 0 ? `.gotoPage(${call})` : path[0] === "do" ? `.method(${call})` : `.gotoPage(${call})`);
  }
  const account = scratch.as ? accountExport(proj, scratch.as) : undefined;
  if (scratch.as && !account) {
    console.error(`waygraph scratch promote: no account "${scratch.as}" found in src/accounts/`);
    process.exit(1);
  }
  const config = configFileOf(proj);
  const labels = (values.label ?? "").split(",").map((l) => l.trim()).filter(Boolean);
  const meta = [`title: ${JSON.stringify(values.title)}`, `description: ${JSON.stringify(values.description)}`, ...(labels.length ? [`labels: ${JSON.stringify(labels)}`] : []), ...(account ? [`as: ${account.name}`] : [])].join(", ");
  const lines = [
    `import { engine } from "${importOf(file, join(proj, (config ?? "config/waygraph.config.ts").replace(/\.mts$/, ".ts")))}";`,
    ...(account ? [`import { ${account.name} } from "${importOf(file, account.file)}";`] : []),
    ...[...imports].map(([n, from]) => `import { ${n} } from "${from}";`),
    "",
    `export const ${camel(name)}Flow = engine`,
    `  .map({ ${meta} })`,
    ...steps.map((s) => `  ${s}`),
  ];
  lines[lines.length - 1] += ";";
  mkdirSync(folder, { recursive: true });
  writeFileSync(file, lines.join("\n") + "\n");
  dropScratch(proj, name);
  console.log(`  created    ${relative(proj, file)}  (the one-off "${name}" is a flow now; waygraph run ${camel(name)}Flow)`);
}

/** The export of the account called `name` in `src/accounts/`. */
function accountExport(proj: string, name: string): { name: string; file: string } | undefined {
  const dir = join(proj, "src", "accounts");
  if (!existsSync(dir)) return undefined;
  for (const f of readdirSync(dir).filter((x) => /\.ts$/.test(x))) {
    const text = readFileSync(join(dir, f), "utf8");
    const found = new RegExp(`export const (\\w+) = account\\(\\s*["']${name}["']`).exec(text);
    if (found?.[1]) return { name: found[1], file: join(dir, f) };
  }
  return undefined;
}
