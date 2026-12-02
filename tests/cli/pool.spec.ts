import { test, expect } from "@playwright/test";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createServer, type Server } from "node:http";
import { join } from "node:path";

/** `baseUrl: [a, b, c]`: the flows spread over the environments, a pinned flow only on its own, a reserved one alone. */

const exec = promisify(execFile);
const CLI = join(import.meta.dirname, "..", "..", "bin", "waygraph");
const project = join(import.meta.dirname, "..", "fixtures", "pool");
const { CHROME_PATH: _c, CHROMIUM_PATH: _cc, ...env } = process.env;
test.describe.configure({ mode: "serial" });

const servers: { name: string; url: string; server: Server; hits: string[] }[] = [];
test.beforeAll(async () => {
  for (const name of ["a", "b", "c"]) {
    const hits: string[] = [];
    const server = createServer((req, res) => {
      const m = /^\/hit\/(\w+)/.exec(req.url ?? "");
      if (m) hits.push(m[1] as string);
      res.writeHead(200, { "content-type": "text/html" }).end(`<h1>${name}</h1>`);
    });
    await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
    servers.push({ name, url: `http://127.0.0.1:${(server.address() as { port: number }).port}`, server, hits });
  }
});
test.afterAll(() => servers.forEach((s) => s.server.close()));
test.beforeEach(() => servers.forEach((s) => (s.hits.length = 0)));

const poolEnv = (extra: Record<string, string> = {}) => ({ ...env, WAYGRAPH_HEADED: "0", WAYGRAPH_RUN_LOG: "0", POOL_URLS: servers.map((s) => s.url).join(","), ...extra });
const where = (flow: string) => servers.filter((s) => s.hits.includes(flow)).map((s) => s.name);

test("run --label plays every flow once, spread over the environments", async () => {
  const { stderr } = await exec(process.execPath, [CLI, "run", "--label", "pool"], { cwd: project, env: poolEnv({ POOL_PIN: servers[2]!.url }) });
  expect(stderr).toContain("5 of 5 flows with pool passed");
  for (const flow of ["a", "b", "c", "d", "clean"]) expect(where(flow), flow).toHaveLength(1);
  // The pinned flow is only on its environment; the others used more than one.
  expect(where("clean")).toEqual(["c"]);
  expect(servers.filter((s) => s.hits.length > 0).length).toBeGreaterThan(1);
});

test("an exclusive pinned flow reserves its environment: nothing else plays there", async () => {
  await exec(process.execPath, [CLI, "run", "--label", "pool"], { cwd: project, env: poolEnv({ POOL_PIN: servers[2]!.url, POOL_EXCLUSIVE: "1" }) });
  expect(servers[2]!.hits).toEqual(["clean"]);
  expect([...servers[0]!.hits, ...servers[1]!.hits].sort()).toEqual(["a", "b", "c", "d"]);
});

test("--base-url pins the whole run to one environment, over the list and a flow's pin", async () => {
  await exec(process.execPath, [CLI, "run", "--label", "pool", "--base-url", servers[1]!.url], { cwd: project, env: poolEnv({ POOL_PIN: servers[2]!.url }) });
  expect(servers[1]!.hits.sort()).toEqual(["a", "b", "c", "clean", "d"]);
  expect(servers[0]!.hits).toEqual([]);
  expect(servers[2]!.hits).toEqual([]);
});

test("a single flow run on its own goes to its pin, not the default (the first)", async () => {
  await exec(process.execPath, [CLI, "run", "cleanFlow"], { cwd: project, env: poolEnv({ POOL_PIN: servers[2]!.url }) });
  expect(where("clean")).toEqual(["c"]);
  await exec(process.execPath, [CLI, "run", "aFlow"], { cwd: project, env: poolEnv({ POOL_PIN: servers[2]!.url }) });
  expect(where("a")).toEqual(["a"]);
});

test("waygraph test over the list plays each flow once, on its own environment", async () => {
  await exec(process.execPath, [CLI, "test", "--reporter=line"], { cwd: project, env: poolEnv({ POOL_PIN: servers[2]!.url, POOL_EXCLUSIVE: "1" }) });
  expect(servers[2]!.hits).toEqual(["clean"]);
  expect([...servers[0]!.hits, ...servers[1]!.hits].sort()).toEqual(["a", "b", "c", "d"]);
});
