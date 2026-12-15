// One-off runs worth another go: `waygraph run --steps "…" --save name` keeps the steps in `.waygraph/scratch/name.json` (not in
// the repo: `.waygraph/` is ignored), `--steps @name` plays them again, and `waygraph scratch promote name` turns them into a real flow.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** What a saved one-off is: the steps as written, and the account it signs in as. */
export interface Scratch {
  steps: string;
  as?: string;
}

const NAME = /^[A-Za-z0-9][\w-]*$/;
const dirOf = (proj: string) => join(proj, ".waygraph", "scratch");
const fileOf = (proj: string, name: string) => join(dirOf(proj), `${name}.json`);

export function saveScratch(proj: string, name: string, scratch: Scratch): void {
  if (!NAME.test(name)) throw new Error(`waygraph: --save ${JSON.stringify(name)}: use letters, digits, dashes and underscores`);
  mkdirSync(dirOf(proj), { recursive: true });
  writeFileSync(fileOf(proj, name), JSON.stringify(scratch, null, 2) + "\n");
}

export function readScratch(proj: string, name: string): Scratch {
  if (!NAME.test(name) || !existsSync(fileOf(proj, name))) throw new Error(`waygraph: no saved one-off "${name}" (waygraph scratch list)`);
  return JSON.parse(readFileSync(fileOf(proj, name), "utf8")) as Scratch;
}

export function listScratch(proj: string): { name: string; scratch: Scratch }[] {
  if (!existsSync(dirOf(proj))) return [];
  return readdirSync(dirOf(proj)).filter((f) => f.endsWith(".json")).sort().map((f) => ({ name: f.replace(/\.json$/, ""), scratch: JSON.parse(readFileSync(join(dirOf(proj), f), "utf8")) as Scratch }));
}

export function dropScratch(proj: string, name: string): void {
  rmSync(fileOf(proj, name), { force: true });
}
