// The manifest: everything a project defines, as plain JSON. `waygraph manifest` prints it; Waygraph Studio and map packages
// read it instead of importing the project.
import { messageOf } from "../engine/errors.js";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { loadAccounts, scanProject } from "./project.js";
import type { BlockKind } from "../engine/block/kind.js";
import type { ProjectScan, ScanOptions } from "./project.js";
import { MemPage } from "../engine/mem/mem.js";
import { readBlockShape, type ReadShape } from "../engine/read/read-block.js";
import { pageUrls, urlOf } from "./urls.js";
import { describeExpectations } from "../engine/run/expect.js";
import type { SomeBlock } from "../engine/block/some-block.js";
import { groupOf } from "../engine/block/group.js";
import { togetherOf } from "../engine/flow/map-together.js";
import type { Trait } from "../engine/trait/trait.js";
import { walkDir } from "./scan.js";
import { forgetSources, selectorEntries, selectorFilesUnder, selectorsUsed, spanOf, type SelectorEntry, type SourceSpan } from "./selectors.js";
import { flowLabels, labelCovers, labelDeps, labelDescriptions, normalizeLabels, parentOf, type Labels, type LabelsConfig } from "./labels.js";
import { leftOutOf, type RegressionSet } from "./regression.js";
import { siteTree, type SiteTree } from "./site-map.js";
import { loadLayouts, refreshLayoutRoutes } from "./layouts.js";
import { declaredStates, describeSets } from "../engine/mem/state.js";
import { flowInputs, type FlowInput } from "./flow-inputs.js";
import { givenTo } from "../engine/block/access.js";
import { allAccounts } from "../engine/flow/account.js";
import { paneOf } from "../engine/run/pane-page.js";
import type { Panes } from "../engine/flow/panes.js";
import { layoutState } from "../engine/block/kinds/layout.js";
import { pagesFromScan, type ManifestPage } from "./pages.js";

export const MANIFEST_VERSION = 2;

export interface ManifestBlock {
  /** The states it changes when it lands; `on` when that depends on where it lands. */
  sets?: { key: string; value: boolean | string; on?: string }[];
  /** `file#exportName`, unique across the project. */
  id: string;
  name: string;
  exportName: string;
  kind: BlockKind;
  description: string;
  from: string[];
  to: string[];
  requires: string[];
  /** What the Block promises wherever it's used (its `expect`), in words; per outcome as "if Tag: ...". */
  expect: string[];
  file: string;
  /** The `src/map/` group folder the Block lives in (e.g. `(external)/hoppscotch`), or the map package it came from. */
  map?: string;
  /** Where a Nav or Page Block goes by url: the url, or the pattern a url built from mem makes (`/requests/:id`). */
  url?: string;
  /** A Page Block that opens itself (it has a `url` or a `click`): a way in, as a Nav is. */
  opens?: true;
  /** The query params a Page Block keeps in its address (`?tab=`): state of the page. */
  query?: string[];
  /** A Block written in a page: which group of it (`do`, `expects`, `links`), the page's id, and its key there. */
  group?: "do" | "expects" | "links";
  owner?: string;
  key?: string;
  /** The lines of `file` that define it. */
  source?: SourceSpan;
  /** What it checks before acting and on arrival: each Trait as data, or `"dynamic"` when a function builds them. */
  checks: { precondition: ManifestCheck[] | "dynamic"; verify: ManifestCheck[] | "dynamic" };
  /** The selector entries its definition reads (`LoginSel.submit`), from the project's selector files. */
  selectors: SelectorEntry[];
  /** The accounts it's given (`for`): who can open a page, who has a Method's button, who sees a layout's link. */
  for?: string[];
}

/** A layout: the pages it covers and what it offers on them. */
export interface ManifestLayout {
  name: string;
  /** `file#exportName`. */
  id: string;
  file: string;
  /** The Checkpoints it covers (its folder's pages, or its `on`). */
  covers: string[];
  /** Its links: where each leads (a page, or `"parent"`), its selector, and who sees it (no `for`: everyone). */
  links: { name: string; block: string; to: string; selector?: string; for?: string[] }[];
  /** Its actions, by name, and the Method each is. */
  actions: { name: string; block: string }[];
  /** Its Read Block's name, when it says what it shows. */
  read?: string;
  /** The names of what it handles wherever it shows up (a cookie banner). */
  interrupts?: string[];
}

/** A Trait as data: its name, what it wants, and the element it looks at. */
export interface ManifestCheck {
  name: string;
  wants?: string;
  selector?: string;
}

export interface ManifestFlow {
  /** `file#exportName`. */
  id: string;
  exportName: string;
  file: string;
  source?: SourceSpan;
  /** Its labels, from the config's `labels` (`waygraph test --flows --label auth`). */
  labels: string[];
  /** Why the default regression set leaves this flow out of the full run (the label that excludes it, or `not in …`): it runs only when picked. */
  leftOut?: string;
  /** The folders under `src/flows/` (the page or `(user-story)` it belongs to) and the file's name (the outcome). */
  useCase: { path: string[]; outcome: string };
  /** Block names in run order, nested flows flattened. */
  steps: string[];
  /** The line of the flow's file each entry of `steps` was written on; null for a step from another file (a nested flow's). */
  stepLines: (number | null)[];
  /** What each step expects (the Block's and the step's own), in words: one list per entry of `steps`. */
  stepExpects: string[][];
  /** The environment it is pinned to (`map({ baseUrl })`) and whether it runs alone there (`exclusive`). */
  baseUrl?: string;
  exclusive?: true;
  /** The steps that open a page on purpose to be refused (`.refused()`): the step's index, the pages it opens and where the app lands. */
  refused?: { step: number; pages: string[]; landing: string }[];
  /** The flow's preconditions (`map({ given })`), by Block name. */
  given?: string[];
  /** The named groups (`engine.given(name, [...])`) those preconditions came from. */
  givenGroups?: string[];
  /** What the flow says about itself (`map({ title, description, ticket, owner })`). */
  title?: string;
  description?: string;
  ticket?: string;
  /** Where its recording is saved (`map({ video })`). */
  video?: string;
  owner?: string;
  /** What it needs from whoever plays it: the keys no step or account gives. */
  inputs: FlowInput[];
  settings: { memStub?: true; expectedFailure?: string; sessionReset?: true; demoPace?: unknown; overlay?: Record<string, boolean> };
  /** Its panes (`map({ panes })`): who is signed in in each, its device, the pane whose context it shares. */
  panes?: { name: string; as?: string; device?: unknown; with?: string }[];
  /** The pane each entry of `steps` plays in, in a flow with panes. */
  stepPanes?: (string | null)[];
  /** For each entry of `steps` that holds other steps (a fast-forward), what it holds; null for any other. Missing when none does. */
  stepInner?: ({ kind: "fast-forward" | "together"; steps: string[]; branches?: string[][] } | null)[];
  /** For each entry of `steps` that belongs to a named part (`steps("name", …)`), the part and which play of it; null for any other. Missing when none does. */
  stepGroups?: ({ name: string; id: number } | null)[];
}

/** A Read Block: which Checkpoints it reads and the shape of what it returns. */
export interface ManifestReadBlock {
  id: string;
  name: string;
  exportName: string;
  description: string;
  /** Checkpoint tags it reads on (`"*"` = every page). */
  from: string[];
  requires: string[];
  /** Field path -> shape (`"catalog.items": [{ name: "string", price: "number" }]`); absent when `read` needs Mem to build. */
  fields?: Record<string, ReadShape>;
  /** Why `fields` is absent. */
  fieldsError?: string;
  file: string;
  map?: string;
  source?: SourceSpan;
}

export interface Manifest {
  version: number;
  /** `baseUrl`: the address relative urls start from (`WAYGRAPH_BASE_URL`, the config's `baseUrl`), when one is set. */
  project: { name: string; dir: string; waygraph: string; baseUrl?: string; baseUrls?: string[]; baseUrlFrom?: string; env?: { mode: string; files: string[] } };
  /** The project's config file and what it resolves to (as JSON: a function shows as a word), when it has one. */
  config?: { file: string; values: unknown };
  checkpoints: string[];
  /** The states the project declares (`state()` mem keys): what the application can be in, and where each starts. */
  states: { key: string; initial: boolean | string }[];
  maps: string[];
  blocks: ManifestBlock[];
  /** Every Page Block, with what it holds (its moves, expectations and links by key) and what it covers. */
  pages: ManifestPage[];
  /** The addresses each Checkpoint's page is known by: its Navs' urls and the urls its Blocks' verify checks. */
  pageUrls: Record<string, string[]>;
  /** The site map: each page under the page or folder its address hangs from (what breadcrumbs follow). */
  siteTree: SiteTree;
  /** What each Checkpoint's page shows, from its Read Blocks (version 2+). */
  readBlocks: ManifestReadBlock[];
  flows: ManifestFlow[];
  /** The UI many pages share: each layout, what it covers and offers. */
  layouts: ManifestLayout[];
  /** The project's accounts (`src/accounts/`), by name: who a flow can run as, and who `for` gives things to. */
  accounts: string[];
  /** Each account with how long its session lasts (`ttl`) and the Traits that say a kept session is still signed in (`stillIn`). */
  accountDetails: { name: string; ttlMs?: number; stillIn?: ManifestCheck[] }[];
  /** What the full run leaves out (the labels with `regression: false`) and which flows that takes, as one set named `default`; missing when no label leaves any out. */
  regression?: { sets: Record<string, { include?: string[]; exclude?: string[] }>; leftOut: Record<string, Record<string, string>> };
  /** Every label: declared in the config (with its description and the flows it picks) or only carried by flows. */
  labelList: { name: string; description?: string; flows?: string[]; after?: string[]; parent?: string; declared: boolean; count: number }[];
  /** Every entry of the project's selector files (`_sel.ts`, `*.sel.ts`), file by file. */
  selectors: SelectorEntry[];
  skipped: ProjectScan["skipped"];
}

/** A Block's precondition or verify as data. */
function checksOf(list: Trait[] | ((input: never) => Trait[]) | undefined): ManifestCheck[] | "dynamic" {
  if (typeof list === "function") return "dynamic";
  return (list ?? []).map((t) => ({ name: t.name, ...(t.wants ? { wants: t.wants } : {}), ...(t.selector ? { selector: t.selector } : {}) }));
}

function packageVersion(): string {
  try {
    return JSON.parse(readFileSync(join(dirname(new URL(import.meta.url).pathname), "..", "..", "package.json"), "utf8")).version;
  } catch {
    return "unknown";
  }
}

function projectName(dir: string): string {
  try {
    return JSON.parse(readFileSync(join(dir, "package.json"), "utf8")).name ?? dir;
  } catch {
    return dir;
  }
}

/** `(external)/hoppscotch` for `src/map/(external)/hoppscotch/_methods/x.block.ts`: the group plus its first folder. */
function mapGroupOf(file: string): string | undefined {
  const parts = file.split(/[\\/]/);
  const i = parts.indexOf("map");
  if (i < 0 || parts[i - 1] !== "src") return undefined;
  const rest = parts.slice(i + 1, -1);
  if (rest.length === 0) return undefined;
  return /^\(.*\)$/.test(rest[0]!) && rest[1] && !rest[1].startsWith("_") ? `${rest[0]}/${rest[1]}` : rest[0];
}

function useCaseOf(file: string): ManifestFlow["useCase"] {
  const parts = file.split(/[\\/]/);
  const i = parts.indexOf("flows");
  const folders = i >= 0 ? parts.slice(i + 1, -1) : [];
  return { path: folders, outcome: parts[parts.length - 1]!.replace(/\.flow\.ts$/, "") };
}

/** A flow's panes and each step's pane, when it has panes. */
function panesOf(steps: { block: SomeBlock }[]): Pick<ManifestFlow, "panes" | "stepPanes"> {
  const panes = steps.map((s) => paneOf(s.block)).find(Boolean)?.panes as Panes | undefined;
  if (!panes) return {};
  return {
    panes: Object.entries(panes).map(([name, p]) => ({
      name,
      ...(p.as ? { as: p.as.name } : {}),
      ...(p.device !== undefined ? { device: p.device } : {}),
      ...(p.with !== undefined ? { with: p.with } : {}),
    })),
    stepPanes: steps.map((s) => paneOf(s.block)?.name ?? null),
  };
}

const queryOf = (block: object): string[] | undefined => (block as { __waygraphQuery?: readonly string[] }).__waygraphQuery?.slice();

/** Where a Block written in a page sits: `Login.do.submit` is `do`, key `submit`, of the page `Login`. */
function heldBy(exportName: string, file: string): Pick<ManifestBlock, "group" | "owner" | "key"> {
  const [owner, group, key] = exportName.split(".");
  return owner && key && (group === "do" || group === "expects" || group === "links") ? { group, owner: `${file}#${owner}`, key } : {};
}

/** Builds the manifest from a scan. */
export function manifestFromScan(scan: ProjectScan, labels?: Labels, regression?: RegressionSet, extras: { labelSpecs?: LabelsConfig | undefined; regressions?: Record<string, RegressionSet> | undefined } = {}): Manifest {
  const { labelSpecs, regressions } = extras;
  const checkpoints = new Set<string>();
  const maps = new Set<string>();
  forgetSources();
  const blocks: ManifestBlock[] = scan.blocks.map((b) => {
    for (const t of [...b.from, ...b.to]) if (t !== "*") checkpoints.add(t);
    const map = b.map ?? mapGroupOf(b.file);
    const url = urlOf(b.block);
    if (map) maps.add(map);
    const source = spanOf(b.absFile, b.exportName);
    const given = givenTo(b.block);
    const instruction = (b.block as { instruction?: { precondition?: Trait[] | ((i: never) => Trait[]); verify?: Trait[] | ((o: never) => Trait[]) } }).instruction;
    return {
      id: `${b.file}#${b.exportName}`,
      name: b.name,
      exportName: b.exportName,
      kind: b.kind,
      description: b.description,
      from: b.from,
      to: b.to,
      requires: b.requires,
      expect: describeExpectations(b.block),
      file: b.file,
      ...(map ? { map } : {}),
      ...(url ? { url } : {}),
      ...heldBy(b.exportName, b.file),
      ...((): { query?: string[] } => { const q = queryOf(b.block); return q ? { query: q } : {}; })(),
      ...((b.block as { __waygraphPageDeepLink?: boolean }).__waygraphPageDeepLink ? { opens: true as const } : {}),
      ...(source ? { source } : {}),
      checks: { precondition: checksOf(instruction?.precondition), verify: checksOf(instruction?.verify) },
      selectors: selectorsUsed(b.absFile, b.exportName, scan.projectDir),
      ...(given ? { for: [...given] } : {}),
      ...(describeSets(b.block, b.to).length ? { sets: describeSets(b.block, b.to) } : {}),
    };
  });
  const urls = pageUrls(scan.blocks);
  const flows: ManifestFlow[] = scan.flows.map((f) => {
    const flow = f.flow as {
      blocks: () => { name: string; block: SomeBlock; given?: true }[];
      memStub?: boolean;
      expectedFailureReason?: string;
      baseUrl?: string | undefined;
      exclusive?: boolean | undefined;
      meta?: import("../engine/flow/map-options.js").FlowMeta;
      resetSession?: boolean;
      demoPace?: unknown;
      overlay?: Record<string, boolean> | undefined;
    };
    const source = spanOf(f.absFile, f.exportName);
    return {
      id: `${f.file}#${f.exportName}`,
      exportName: f.exportName,
      file: f.file,
      ...(source ? { source } : {}),
      labels: flowLabels(flow.meta?.labels, labels, f.file, f.exportName),
      ...leftOutField(regression, flowLabels(flow.meta?.labels, labels, f.file, f.exportName)),
      ...(flow.meta?.title ? { title: flow.meta.title } : {}),
      ...(flow.meta?.description ? { description: flow.meta.description } : {}),
      ...(flow.meta?.ticket ? { ticket: flow.meta.ticket } : {}),
      ...(flow.meta?.video ? { video: flow.meta.video } : {}),
      ...(flow.meta?.owner ? { owner: flow.meta.owner } : {}),
      useCase: useCaseOf(f.file),
      steps: flow.blocks().map((s) => s.name),
      stepLines: flow.blocks().map((s) => {
        const at = (s.block as { __waygraphAt?: { file: string; line: number } }).__waygraphAt;
        return at && (at.file === f.absFile || at.file.endsWith(f.file)) ? at.line : null;
      }),
      stepExpects: flow.blocks().map((s) => describeExpectations(s.block)),
      ...innerOf(flow.blocks()),
      ...groupsOf(flow.blocks()),
      inputs: flowInputs(flow.blocks(), flow.memStub === true),
      ...(flow.baseUrl ? { baseUrl: flow.baseUrl } : {}),
      ...(flow.exclusive ? { exclusive: true as const } : {}),
      ...givenGroupsOf(flow.blocks()),
      ...refusedOf(flow.blocks()),
      ...(flow.blocks().some((s) => s.given) ? { given: flow.blocks().filter((s) => s.given).map((s) => s.name) } : {}),
      ...panesOf(flow.blocks()),
      settings: {
        ...(flow.memStub ? { memStub: true as const } : {}),
        ...(flow.expectedFailureReason ? { expectedFailure: flow.expectedFailureReason } : {}),
        ...(flow.resetSession ? { sessionReset: true as const } : {}),
        ...(flow.demoPace !== undefined ? { demoPace: flow.demoPace } : {}),
        ...(flow.overlay ? { overlay: flow.overlay } : {}),
      },
    };
  });
  const readBlocks: ManifestReadBlock[] = scan.readBlocks.map((r) => {
    let shape: Pick<ManifestReadBlock, "fields" | "fieldsError">;
    try {
      shape = { fields: readBlockShape(r.block, new MemPage()) };
    } catch (err) {
      shape = { fieldsError: messageOf(err) };
    }
    for (const t of r.block.from) if (t !== "*") checkpoints.add(t);
    const source = spanOf(r.absFile, r.exportName.split(".")[0]!);
    return {
      id: `${r.file}#${r.exportName}`,
      name: r.block.name,
      exportName: r.exportName,
      description: r.block.description,
      from: [...r.block.from],
      requires: r.block.requires.map((k) => k.name),
      ...shape,
      file: r.file,
      ...(r.map ? { map: r.map } : {}),
      ...(source ? { source } : {}),
    };
  });
  return {
    version: MANIFEST_VERSION,
    project: { name: projectName(scan.projectDir), dir: scan.projectDir, waygraph: packageVersion() },
    checkpoints: [...checkpoints].sort(),
    maps: [...maps].sort(),
    blocks,
    pages: pagesFromScan(scan),
    pageUrls: urls,
    siteTree: siteTree([...checkpoints].sort(), urls, undefined),
    readBlocks,
    flows,
    selectors: selectorFilesUnder(scan.projectDir, walkDir).flatMap((file) => selectorEntries(join(scan.projectDir, file), file)),
    states: declaredStates(),
    accounts: allAccounts().map((a) => a.name).sort(),
    accountDetails: allAccounts().map((a) => ({ name: a.name, ...(a.ttlMs !== undefined ? { ttlMs: a.ttlMs } : {}), ...(a.stillIn?.length ? { stillIn: a.stillIn.map((t) => ({ name: t.name, ...(t.wants ? { wants: t.wants } : {}) })) } : {}) })).sort((x, y) => x.name.localeCompare(y.name)),
    labelList: labelListOf(labelSpecs, flows),
    ...(regressions ? { regression: { sets: Object.fromEntries(Object.entries(regressions).map(([n, s]) => [n, { ...(s.include ? { include: [...s.include] } : {}), ...(s.exclude ? { exclude: [...s.exclude] } : {}) }])), leftOut: leftOutBySet(regressions, flows) } } : {}),
    layouts: scan.layouts.map(({ layout, exportName, file }) => ({
      name: layout.name,
      id: `${file}#${exportName}`,
      file,
      covers: [...layoutState(layout.name).covers],
      links: Object.entries(layout.go).map(([name, nav]) => {
        const meta = nav as { __waygraphNavClick?: unknown; __waygraphLayout?: { parent?: boolean }; __waygraphTo?: string[] };
        const allowed = layout.access[name];
        return {
          name,
          block: nav.name,
          to: meta.__waygraphLayout?.parent ? "parent" : (meta.__waygraphTo?.[0] ?? ""),
          ...(typeof meta.__waygraphNavClick === "string" ? { selector: meta.__waygraphNavClick } : {}),
          ...(allowed ? { for: [...allowed] } : {}),
        };
      }),
      actions: Object.keys(layout.do).map((name) => ({ name, block: (layout.do as Record<string, { name: string }>)[name]?.name ?? name })),
      ...(layout.readBlock ? { read: layout.readBlock.name } : {}),
      ...(layout.interrupts.length ? { interrupts: [...layout.interrupts] } : {}),
    })),
    skipped: scan.skipped,
  };
}

/** Scans the project and returns its manifest. */
export async function buildManifest(
  projectDir: string,
  opts: ScanOptions & { baseUrl?: string | undefined; baseUrls?: string[] | undefined; baseUrlFrom?: string | undefined; env?: { mode: string; files: string[] } | undefined; config?: Manifest["config"]; labels?: Labels | undefined; labelSpecs?: LabelsConfig | undefined; regression?: RegressionSet | undefined; regressions?: Record<string, RegressionSet> | undefined } = {},
): Promise<Manifest> {
  const { baseUrl, baseUrls, baseUrlFrom, env, config, labels, labelSpecs, regression, regressions, ...scanOpts } = opts;
  const scan = await scanProject(projectDir, scanOpts);
  // Layouts cover the pages under their folders: loaded with the site map the scan gives, before the manifest reads them.
  const urls = pageUrls(scan.blocks);
  await loadLayouts(projectDir, siteTree(Object.keys(urls), urls, baseUrl));
  refreshLayoutRoutes(scan);
  await loadAccounts(projectDir);
  const manifest = manifestFromScan(scan, labels, regression, { labelSpecs, regressions });
  // The base url says which site a page's path is on.
  const tree = baseUrl ? siteTree(manifest.checkpoints, manifest.pageUrls, baseUrl) : manifest.siteTree;
  return { ...manifest, siteTree: tree, ...(baseUrl || env ? { project: { ...manifest.project, ...(baseUrl ? { baseUrl } : {}), ...(baseUrls && baseUrls.length > 1 ? { baseUrls } : {}), ...(baseUrlFrom ? { baseUrlFrom } : {}), ...(env ? { env } : {}) } } : {}), ...(config ? { config } : {}) };
}


/** The named groups a flow's preconditions came from. */
function givenGroupsOf(infos: readonly { block: SomeBlock; given?: true }[]): { givenGroups?: string[] } {
  const groups = [...new Set(infos.filter((i) => i.given).flatMap((i) => (i.block as { __waygraphGivenGroup?: string }).__waygraphGivenGroup ?? []))];
  return groups.length ? { givenGroups: groups } : {};
}

/** `leftOut` for a flow, when the default regression set leaves it out. */
function leftOutField(set: RegressionSet | undefined, own: readonly string[]): { leftOut?: string } {
  const out = leftOutOf(set, own);
  return out ? { leftOut: out } : {};
}

/** The steps a fast-forward holds, per step of the flow (nothing when no step holds any). */
function innerOf(steps: readonly { block: SomeBlock }[]): Pick<ManifestFlow, "stepInner"> {
  const inner = steps.map((s) => {
    const b = s.block as { fastForward?: boolean; steps?: () => readonly { name: string }[] };
    const branches = togetherOf(s.block);
    if (branches) return { kind: "together" as const, steps: branches.flat(), branches };
    return b.fastForward === true && typeof b.steps === "function" ? { kind: "fast-forward" as const, steps: b.steps().map((i) => i.name) } : null;
  });
  return inner.some(Boolean) ? { stepInner: inner } : {};
}

/** The named part each step belongs to (`steps("name", …)`), when any does. */
function groupsOf(steps: readonly { block: SomeBlock }[]): Pick<ManifestFlow, "stepGroups"> {
  const groups = steps.map((s) => groupOf(s.block) ?? null);
  return groups.some(Boolean) ? { stepGroups: groups } : {};
}

/** The `.refused()` steps of a flow: which pages each opens and where the app is expected to land. */
function refusedOf(infos: readonly { block: SomeBlock; given?: true; cleanup?: true }[]): { refused?: { step: number; pages: string[]; landing: string }[] } {
  const found = infos.flatMap((info, step) => {
    const pages = (info.block as { __waygraphRefused?: readonly string[] }).__waygraphRefused;
    const landing = (info.block as { __waygraphTo?: readonly string[] }).__waygraphTo?.[0];
    return pages && landing ? [{ step, pages: [...pages], landing }] : [];
  });
  return found.length ? { refused: found } : {};
}

/** Every label: the config's (with description and the flows it picks) first, then those only flows carry. */
function labelListOf(specs: LabelsConfig | undefined, flows: readonly ManifestFlow[]): Manifest["labelList"] {
  const declared = normalizeLabels(specs);
  const described = labelDescriptions(specs);
  const waits = labelDeps(specs);
  // A label counts the flows beneath it too: `checkout` has those of `checkout/guest`.
  const count = (name: string) => flows.filter((f) => f.labels.some((own) => labelCovers(name, own))).length;
  const names = [...new Set([...Object.keys(declared), ...flows.flatMap((f) => f.labels)])];
  return names.map((name) => ({
    name,
    ...(described[name] ? { description: described[name] } : {}),
    ...(declared[name]?.length ? { flows: [...(declared[name] ?? [])] } : {}),
    ...(waits[name]?.length ? { after: waits[name] } : {}),
    ...(parentOf(name) !== undefined ? { parent: parentOf(name)! } : {}),
    declared: name in declared,
    count: count(name),
  }));
}

/** For each regression set, the flows it leaves out and why. */
function leftOutBySet(sets: Record<string, RegressionSet>, flows: readonly ManifestFlow[]): Record<string, Record<string, string>> {
  return Object.fromEntries(Object.entries(sets).map(([name, set]) => [name, Object.fromEntries(flows.flatMap((f) => { const why = leftOutOf(set, f.labels); return why ? [[f.exportName, why]] : []; }))]));
}
