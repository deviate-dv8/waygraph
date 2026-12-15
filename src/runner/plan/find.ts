// Finds a Block or Flow in the project (and its installed map packages) by export name or Block name.
import { relative } from "node:path";
import { pathToFileURL } from "node:url";
import { isBlockLike, isFlowLike, walkDir } from "../../manifest/scan.js";
import type { AnyBlock } from "../../manifest/scan.js";
import { isLayout } from "../../engine/block/kinds/layout.js";
import type { Flow } from "../../engine/flow/flow.js";
import type { Checkpoint } from "../../engine/checkpoint/checkpoint.js";

export interface FoundBlock {
  /** A Method that takes arguments (`Registry.do.fillSearch("MCH-1")`) was called with the segment's payload: it isn't mem. */
  argsUsed?: boolean;
  block: AnyBlock;
  exportName: string;
  file: string;
}

/** A flow: a map() chain with at least one step. */
function isFlow(val: unknown): val is Flow<Checkpoint<string>> {
  return isFlowLike(val);
}
import { installedMapPackages, mapPackageBlockFiles } from "../../manifest/maps.js";
import { reportImportError } from "../../manifest/project.js";


/** Each file's module, in order; a file that fails to import is reported and skipped. */
async function* importEach(projectDir: string, files: readonly string[]): AsyncGenerator<{ file: string; mod: Record<string, unknown> }> {
  for (const file of files) {
    try {
      yield { file, mod: await import(pathToFileURL(file).href) };
    } catch (err) {
      reportImportError(relative(projectDir, file), err);
    }
  }
}

export async function findBlock(projectDir: string, ref: string, payload?: string): Promise<FoundBlock> {
  const files = [...walkDir(projectDir, /\.block\.ts$/), ...installedMapPackages(projectDir).flatMap(mapPackageBlockFiles)];
  const byRuntimeName: FoundBlock[] = [];
  for await (const { file, mod } of importEach(projectDir, files)) {
    // A layout's links are Blocks too, by their place (Menu.go.logout) or their name (menu-logout).
    const candidates = Object.entries(mod).flatMap(([exportName, exported]): [string, unknown][] =>
      isLayout(exported) ? Object.entries(exported.go).map(([key, nav]) => [`${exportName}.go.${key}`, nav]) : [[exportName, exported]],
    );
    for (const [exportName, exported] of candidates) {
      if (!isBlockLike(exported)) continue;
      if (exportName === ref) return { block: exported, exportName, file };
      if (exported.name === ref) byRuntimeName.push({ block: exported, exportName, file });
    }
  }
  const inPage = ref.includes(".") ? await findInPage(files, projectDir, ref, payload) : undefined;
  if (inPage) return inPage;
  if (byRuntimeName.length === 1) return byRuntimeName[0]!;
  if (byRuntimeName.length > 1) {
    throw new Error(
      "waygraph run --blocks: \"" + ref + "\" matches " + byRuntimeName.length + " Blocks by name - " +
        byRuntimeName.map((b) => b.exportName + " (" + b.file + ")").join(", ") +
        ". Use the export name to disambiguate.",
    );
  }
  throw new Error("waygraph run --blocks: no Block named \"" + ref + "\" found under " + projectDir);
}


/**
 * Finds an already-defined Flow by its export name (e.g. loginFlow) among
 * the project's *.flow.ts files - "I already have this wired up, just point
 * the stepper at it, no chain spec to hand-write." Flows have no runtime
 * .name of their own (unlike Blocks), so this only matches by export
 * identifier. Returns null (not a throw) when nothing matches - the caller
 * falls back to ordinary block-chain spec parsing.
 */
export async function findFlow(projectDir: string, flowName: string): Promise<Flow<Checkpoint<string>> | null> {
  const files = walkDir(projectDir, /\.flow\.ts$/);
  for await (const { mod } of importEach(projectDir, files)) {
    const candidate = mod[flowName];
    if (isFlow(candidate)) return candidate;
  }
  return null;
}

/**
 * A step of a page by its place, `Registry.do.fillSearch` (or `.expects.x`, `.links.x`): what a flow writes. A Method that takes
 * arguments is called with the segment's payload written as arguments, `Registry.do.fillSearch("MCH-0111")`.
 */
async function findInPage(files: readonly string[], projectDir: string, ref: string, payload: string | undefined): Promise<FoundBlock | undefined> {
  const [head, ...path] = ref.split(".");
  let hint: string | undefined;
  for await (const { file, mod } of importEach(projectDir, files)) {
    let at: unknown = head === undefined ? undefined : mod[head];
    // The page is there but its Method isn't: say what the page has.
    if (at !== undefined && typeof at === "object") {
      let parent = at as Record<string, unknown>;
      for (const [i, key] of path.entries()) {
        const next = parent[key];
        if (next === undefined && i < path.length) {
          hint ??= `${[head, ...path.slice(0, i)].join(".")} has no "${key}": it has ${Object.keys(parent).join(", ") || "nothing"}`;
          break;
        }
        if (next === null || typeof next !== "object") break;
        parent = next as Record<string, unknown>;
      }
    }
    for (const key of path) at = at === null || typeof at !== "object" ? undefined : (at as Record<string, unknown>)[key];
    if (at === undefined) continue;
    if (typeof at === "function") {
      const args = payload === undefined || payload.trim() === "" ? [] : (JSON.parse(`[${payload}]`) as unknown[]);
      const made: unknown = (at as (...a: unknown[]) => unknown)(...args);
      if (isBlockLike(made)) return { block: made, exportName: ref, file, argsUsed: true };
    } else if (isBlockLike(at)) return { block: at, exportName: ref, file };
  }
  if (hint) throw new Error(`waygraph run: ${hint}`);
  return undefined;
}
