import { test, expect } from "@playwright/test";
import { execFile } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import { join } from "node:path";
import { promisify } from "node:util";

// An account with a ttl keeps its session for later runs. A flow that starts signed in expects the browser where the sign-in
// left it, so a restored session goes back there: the second run, which signs in with nothing, passes the same flow.
const exec = promisify(execFile);
const CLI = join(import.meta.dirname, "..", "..", "bin", "waygraph");
const dir = join(import.meta.dirname, ".tmp-session-landing");
let server: Server;
let base = "";

test.beforeAll(async () => {
  server = createServer((req, res) => {
    if (req.url === "/in") return void res.writeHead(302, { location: "/home", "set-cookie": "who=me; Path=/" }).end();
    const signedIn = (req.headers.cookie ?? "").includes("who=me");
    res.writeHead(200, { "content-type": "text/html" }).end(req.url === "/home" && signedIn ? `<h1 id="t">home</h1>` : `<h1 id="t">login</h1><a id="in" href="/in">sign in</a>`);
  });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
});
test.afterAll(async () => {
  server.close();
  await rm(dir, { recursive: true, force: true });
});

test("a restored session lands where the sign-in left the browser", async () => {
  test.setTimeout(120_000);
  await mkdir(join(dir, "src", "flows"), { recursive: true });
  await mkdir(join(dir, "src", "accounts"), { recursive: true });
  await writeFile(
    join(dir, "src", "flows", "home.flow.ts"),
    `import { account, checkpoint, defineMethodBlock, defineNavBlock, map, Trait } from "waygraph";
const Login = checkpoint("Login");
const Home = checkpoint("Home");
const open = defineNavBlock({ name: "open-login", checkpoint: Login, url: "/", verify: [Trait.text("#t", "login")] });
const submit = defineMethodBlock({ name: "sign-in", from: Login, to: Home, act: (page) => page.locator("#in").click(), verify: [Trait.text("#t", "home")] });
const look = defineMethodBlock({ name: "look", from: Home, to: Home, act: async () => {}, verify: [Trait.text("#t", "home")] });
export const signInFlow = map().gotoPage(open).method(submit);
export const Me = account("me", { signIn: signInFlow, ttl: "5m" });
export const homeFlow = map({ as: Me }).method(look);
`,
  );
  const env = { ...process.env, WAYGRAPH_HEADED: "0", WAYGRAPH_BASE_URL: base, WAYGRAPH_SESSIONS: join(dir, "sessions") };
  await exec(process.execPath, [CLI, "run", "homeFlow", dir], { env, timeout: 50_000 });
  // The second run restores the saved session: nothing signs in, and the flow still starts on the home page.
  const second = await exec(process.execPath, [CLI, "run", "homeFlow", dir], { env, timeout: 50_000 });
  expect(second.stdout + second.stderr).not.toContain("failed");
});
