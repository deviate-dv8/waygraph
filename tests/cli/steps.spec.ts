import { test, expect } from "@playwright/test";
import { execFile } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";

// `waygraph run --steps "Page, Page.do.method(args), …"`: a one-off run of a page's steps, no flow file to write.
const exec = promisify(execFile);
const CLI = join(import.meta.dirname, "..", "..", "bin", "waygraph");
const dir = join(import.meta.dirname, ".tmp-steps");
const env = { ...process.env, WAYGRAPH_HEADED: "0" };
test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  await mkdir(join(dir, "src", "map"), { recursive: true });
  await writeFile(
    join(dir, "src", "map", "home.block.ts"),
    `import { definePageBlock, Trait } from "waygraph";
export const Home = definePageBlock({
  name: "page-home",
  checkpoint: "Home",
  url: "data:text/html,<input id=q><h1 id=t>ok</h1>",
  verify: [Trait.visible("#q")],
  do: (self) => ({
    clear: self.method({ async act(p) { await p.locator("#q").fill(""); } }),
    type: self.method((text: string) => ({ async act(p) { await p.locator("#q").fill(text); } })),
  }),
});
`,
  );
});
test.afterAll(() => rm(dir, { recursive: true, force: true }));

const blocksPlayed = () => {
  const runs = join(dir, ".waygraph", "runs");
  const newest = readdirSync(runs).filter((f) => f.endsWith(".jsonl")).sort().at(-1)!;
  return readFileSync(join(runs, newest), "utf8").trim().split("\n").map((l) => JSON.parse(l) as { type: string; block: string }).filter((e) => e.type === "step:start").map((e) => e.block);
};

test("--steps plays a page and its Methods, one with arguments, without a flow file", async () => {
  test.setTimeout(90_000);
  const { stdout } = await exec(process.execPath, [CLI, "run", "--steps", 'Home, Home.do.clear, Home.do.type("hello, world")', dir], { env, timeout: 80_000 });
  expect(stdout).toContain("chain finished");
  expect(blocksPlayed()).toHaveLength(3);
});

test("a Method that isn't there says what the page has", async () => {
  test.setTimeout(90_000);
  const run = exec(process.execPath, [CLI, "run", "--steps", "Home, Home.do.clea", dir], { env, timeout: 80_000 });
  await expect(run).rejects.toMatchObject({ stderr: expect.stringContaining('Home.do has no "clea": it has clear, type') });
});

test("a one-off is saved under a name, played again with @name, and promoted to a flow that says what it is", async () => {
  test.setTimeout(120_000);
  await exec(process.execPath, [CLI, "run", "--steps", 'Home, Home.do.type("hi")', "--save", "typing", dir], { env, timeout: 80_000 });
  const listed = await exec(process.execPath, [CLI, "scratch", "list", "--project", dir], { env });
  expect(listed.stdout).toContain('typing: Home, Home.do.type("hi")');
  const again = await exec(process.execPath, [CLI, "run", "--steps", "@typing", dir], { env, timeout: 80_000 });
  expect(again.stdout).toContain("chain finished");
  // A flow has to say what it is.
  await expect(exec(process.execPath, [CLI, "scratch", "promote", "typing", "--project", dir], { env })).rejects.toMatchObject({ stderr: expect.stringContaining("--title and --description") });
  await exec(process.execPath, [CLI, "scratch", "promote", "typing", "--title", "Type into the box", "--description", "Types a word.", "--label", "demo", "--project", dir], { env });
  const flow = readFileSync(join(dir, "src", "flows", "home", "typing.flow.ts"), "utf8");
  expect(flow).toContain('import { Home } from "../../map/home.block.js";');
  expect(flow).toContain('.map({ title: "Type into the box", description: "Types a word.", labels: ["demo"] })');
  expect(flow).toContain(".gotoPage(Home)");
  expect(flow).toContain('.method(Home.do.type("hi"))');
  expect((await exec(process.execPath, [CLI, "scratch", "list", "--project", dir], { env })).stdout).toContain("no saved one-offs");
});

test("waygraph context lists the pages with their moves and the flows there already", async () => {
  const { stdout } = await exec(process.execPath, [CLI, "context", dir], { env });
  expect(stdout).toContain("do: clear, type(text)");
  expect(stdout).toMatch(/pages .*\n\s+Home/);
});

test("waygraph check names two flows that play the same steps: a one-off kept twice", async () => {
  test.setTimeout(90_000);
  await mkdir(join(dir, "src", "flows"), { recursive: true });
  await writeFile(
    join(dir, "src", "flows", "twins.flow.ts"),
    `import { map } from "waygraph";
import { Home } from "../map/home.block.js";
export const firstFlow = map({ title: "First", description: "Clears." }).gotoPage(Home).method(Home.do.clear);
export const secondFlow = map({ title: "Second", description: "Clears too." }).gotoPage(Home).method(Home.do.clear);
`,
  );
  const { stderr, stdout } = await exec(process.execPath, [CLI, "check", dir], { env });
  expect(stderr + stdout).toContain("firstFlow and secondFlow play the same steps");
});
