import { configuredExtensions, loadWaygraphConfig } from "../../runtime/waygraph-config.js";
import { defaultRunLogDir, defaultSessionsDir } from "../../runtime/run-log.js";
import { runInherited } from "../util.js";
import { join } from "node:path";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { regressionSets } from "../../manifest/regression.js";
import { walkDir } from "../../manifest/scan.js";
import { packageRoot } from "../util.js";
import { envFlag, envString, setEnv } from "../../engine/env.js";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { hostOf, urlsOf } from "../../engine/base-url.js";
import { Claims, planPool } from "../../runner/pool.js";
import { createServer } from "node:http";
import { lastDurations } from "../../runtime/run-log.js";
import { useProjectBaseUrl } from "../../runtime/waygraph-config.js";
import { flowRows } from "./list.js";
import { printPlan } from "./test-plan.js";
import { labelDeps } from "../../manifest/labels.js";
import { flowRanks, flowWaits } from "../../runner/label-order.js";

export async function testCase(args: string[]): Promise<void> {
      const rest = args.slice(1);
      const proj = process.cwd();
      const localPlaywrightBin = join(proj, "node_modules", ".bin", "playwright");
      const runPw = (pwArgs: string[]) =>
        existsSync(localPlaywrightBin)
          ? runInherited(localPlaywrightBin, pwArgs, proj)
          : runInherited("npx", ["--yes", "playwright", ...pwArgs], proj);

      // report/show-trace are separate top-level `playwright` commands, not
      // `playwright test` subcommands - handled before the `test` forward below.
      if (rest[0] === "report") {
        process.exitCode = await runPw(["show-report", ...rest.slice(1)]);
        return;
      }
      if (rest[0] === "show-trace") {
        if (!rest[1]) {
          console.error("waygraph test show-trace: missing <trace.zip> (or a test-results/ dir)");
          process.exit(1);
        }
        process.exitCode = await runPw(["show-trace", ...rest.slice(1)]);
        return;
      }

      // --plan: what the run would do (the lanes, in time, and what each flow needs), without playing anything.
      const planAt = rest.indexOf("--plan");
      if (planAt >= 0) {
        rest.splice(planAt, 1);
        const take = (name: string) => takeOption(rest, [name]);
        const list = (v: string | undefined) => (v ?? "").split(",").map((x) => x.trim()).filter(Boolean);
        const workers = take("--workers") ?? take("-j");
        const json = rest.includes("--json");
        await printPlan(proj, {
          labels: list(take("--label")),
          regression: take("--regression"),
          include: list(take("--include")),
          exclude: list(take("--exclude")),
          all: rest.includes("--all"),
          ...(workers !== undefined && Number(workers) > 0 ? { workers: Number(workers) } : {}),
          json,
        });
        return;
      }

      // The tests are the project's flows (runtime/playwright-config.ts) unless it has none, `--specs` asks for its Playwright
      // spec files, or a spec file is named. `--flows` still says it outright.
      const flowsAt = rest.indexOf("--flows");
      if (flowsAt >= 0) rest.splice(flowsAt, 1);
      const specsAt = rest.indexOf("--specs");
      if (specsAt >= 0) rest.splice(specsAt, 1);
      const namesSpec = rest.some((a) => /\.(spec|test)\.[cm]?[jt]sx?$/.test(a));
      const playFlows = specsAt < 0 && !namesSpec && (flowsAt >= 0 || walkDir(proj, /\.flow\.ts$/).length > 0);
      if (playFlows) setEnv("WAYGRAPH_FLOW_TESTS", "1");
      // Every run this one makes (each worker, each environment) says which `waygraph test` it is part of.
      if (playFlows && envString("WAYGRAPH_TEST_ID") === undefined) setEnv("WAYGRAPH_TEST_ID", new Date().toISOString().replace(/[:.]/g, "-") + "-" + randomBytes(3).toString("hex"));
      // Labels that wait for others (`after`): the flows tell each other how they ended through a folder of this run's, which every
      // environment's own `waygraph test` and every worker shares.
      if (playFlows && envString("WAYGRAPH_GATE_DIR") === undefined && !rest.includes("--ui") && rest[0] !== "ui") {
        const waits = Object.values(labelDeps((await loadWaygraphConfig(proj))?.labels)).some((after) => after.length > 0);
        if (waits) {
          const gate = mkdtempSync(join(tmpdir(), "waygraph-gate-"));
          setEnv("WAYGRAPH_GATE_DIR", gate);
          process.on("exit", () => rmSync(gate, { recursive: true, force: true }));
        }
      }
      // A baseUrl list (or a flow pinned to an environment): each environment plays its own flows, all at once, as its own `waygraph test`.
      if (playFlows && !envFlag("WAYGRAPH_BASE_URL_FORCED") && (await playOverEnvironments(proj, args))) return;
      // --regression <set>, --include a,b, --exclude c: which of the flows the full run plays (the config's `regression`).
      for (const [flag, name] of [["--regression", "WAYGRAPH_REGRESSION"], ["--include", "WAYGRAPH_INCLUDE"], ["--exclude", "WAYGRAPH_EXCLUDE"]] as const) {
        const value = takeOption(rest, [flag]);
        if (value !== undefined) setEnv(name, value);
      }
      const chosen = envString("WAYGRAPH_REGRESSION");
      if (chosen !== undefined) {
        const sets = Object.keys(regressionSets((await loadWaygraphConfig(proj))?.regression));
        if (!sets.includes(chosen)) {
          console.error(`waygraph test: --regression ${chosen} isn't a set of the config's regression (${sets.join(", ") || "none: regression in config/waygraph.config.ts"})`);
          process.exit(1);
        }
      }
      // --all: the full run plays every flow, whatever the regression set leaves out.
      const allAt = rest.indexOf("--all");
      if (allAt >= 0) {
        rest.splice(allAt, 1);
        setEnv("WAYGRAPH_ALL_FLOWS", "1");
      }
      // --label auth[,smoke]: only the flows with one of these labels (a flow's own `map({ labels })` or the config's; they are the tests' tags).
      const labelAt = rest.findIndex((a) => a === "--label" || a.startsWith("--label="));
      if (labelAt >= 0) {
        const given = rest[labelAt]!.includes("=") ? rest[labelAt]!.slice("--label=".length) : rest[labelAt + 1];
        rest.splice(labelAt, rest[labelAt]!.includes("=") ? 1 : 2);
        const wanted = (given ?? "").split(",").map((l) => l.trim()).filter(Boolean);
        if (!wanted.length) {
          console.error("waygraph test: --label needs a label (a flow's own, map({ labels }), or the config's); waygraph list shows each flow's");
          process.exit(1);
        }
        if (rest.includes("--grep") || rest.includes("-g")) {
          console.error("waygraph test: --label and --grep pick tests both ways; use one");
          process.exit(1);
        }
        // The label itself or one beneath it (`checkout` takes `checkout/guest`), not another that only starts the same (`checkout-old`).
        rest.push("--grep", wanted.map((l) => `@${l.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=/|\\s|$)`).join("|"));
      }
      // Playing flows, the filters go on the flows projects (runtime/playwright-config.ts), not the command line: the
      // exclusive flows' project depends on the rest, and Playwright runs a dependency unfiltered.
      if (playFlows) {
        const grep = takeOption(rest, ["--grep", "-g"]);
        const grepInvert = takeOption(rest, ["--grep-invert"]);
        if (grep !== undefined) setEnv("WAYGRAPH_TEST_GREP", grep);
        if (grepInvert !== undefined) setEnv("WAYGRAPH_TEST_GREP_INVERT", grepInvert);
      }
      // --fresh-sessions: every account signs in again (its saved session isn't used), and saves the new one.
      const freshAt = rest.indexOf("--fresh-sessions");
      if (freshAt >= 0) {
        rest.splice(freshAt, 1);
        setEnv("WAYGRAPH_FRESH_SESSIONS", "1");
      }
      const extensions = await configuredExtensions(proj);
      if (envString("WAYGRAPH_RUN_LOG") === undefined) setEnv("WAYGRAPH_RUN_LOG", defaultRunLogDir(proj));
      if (envString("WAYGRAPH_SESSIONS") === undefined) setEnv("WAYGRAPH_SESSIONS", defaultSessionsDir(proj));
      if (extensions.length > 0) setEnv("WAYGRAPH_EXTENSIONS", extensions.join(","));

      // The Playwright config is built from config/waygraph.config.ts; a project has none of its own.
      setEnv("WAYGRAPH_PROJECT_DIR", proj);
      const configArgs = ["-c", join(packageRoot(), "dist", "runtime", "playwright.config.js")];

      const wantsUi = rest[0] === "ui" || rest.includes("--ui");
      const forwarded = rest[0] === "ui" ? rest.slice(1) : rest;
      const pwArgs =
        wantsUi && !forwarded.includes("--ui")
          ? ["test", ...configArgs, "--ui", ...forwarded]
          : ["test", ...configArgs, ...forwarded];
      process.exitCode = await runPw(pwArgs);
      return;
}

/** Takes `--name value` or `--name=value` (any of `names`) out of `args`, and returns its value. */
function takeOption(args: string[], names: readonly string[]): string | undefined {
  const at = args.findIndex((a) => names.includes(a) || names.some((n) => a.startsWith(`${n}=`)));
  if (at < 0) return undefined;
  const arg = args[at]!;
  const eq = arg.indexOf("=");
  if (eq >= 0) {
    args.splice(at, 1);
    return arg.slice(eq + 1);
  }
  const value = args[at + 1];
  args.splice(at, 2);
  return value;
}

/**
 * `waygraph test` over several environments: the project's `baseUrl` list, and any flow pinned elsewhere. Each environment is its
 * own `waygraph test` (same arguments), all at once, with the flows it may play in the order it should claim them; each test asks
 * this process for its flow when it starts, and the first environment to ask gets it (the others skip it), so a free environment
 * always takes the next flow and none waits on a slow one. Results and report are each environment's own (`test-results-<host>`).
 * What plays alone, alone, after them. Returns whether it did (one environment and no pin: the ordinary run).
 */
async function playOverEnvironments(proj: string, args: string[]): Promise<boolean> {
  await useProjectBaseUrl(proj);
  const pool = urlsOf(envString("WAYGRAPH_BASE_URLS"));
  const rows = await flowRows(proj);
  if (pool.length < 2 && !rows.some((r) => r.pin)) return false;
  const durations = lastDurations(proj);
  const key = (r: { rel: string; name: string }) => `${r.rel}#${r.name}`;
  // Flows that wait for others are claimed after them: an environment never sits on a flow whose wait is queued behind it.
  const orderable = rows.map((r) => ({ key: key(r), labels: r.its }));
  const ranks = flowRanks(orderable, flowWaits(orderable, labelDeps((await loadWaygraphConfig(proj))?.labels)));
  const plan = planPool(rows.map((r) => ({ name: key(r), pin: r.pin, exclusive: r.exclusive, ms: durations.get(r.name), rank: ranks.get(key(r)) })), pool.length ? pool : urlsOf(envString("WAYGRAPH_BASE_URL")));
  const claims = new Claims(plan);
  const server = createServer((req, res) => {
    const asked = new URL(req.url ?? "/", "http://claims");
    const granted = claims.claim(asked.searchParams.get("env") ?? "", asked.searchParams.get("flow") ?? "");
    res.writeHead(200, { "content-type": "text/plain" }).end(granted ? "yes" : "no");
  });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  const claimUrl = `http://127.0.0.1:${(server.address() as { port: number }).port}/claim`;
  const bin = join(packageRoot(), "bin", "waygraph");
  const start = (url: string, flows: string[], claimed: boolean) =>
    new Promise<number>((resolve) => {
      console.error(`waygraph test: ${hostOf(url)} ${claimed ? "claims from" : "plays"} ${flows.length} flow${flows.length === 1 ? "" : "s"}${plan.reserved.has(url) ? " (reserved for pinned flows)" : ""}`);
      // One flow at a time on an environment (a clone shares its database), unless --workers says otherwise.
      const own = args.some((a) => a === "-j" || a.startsWith("--workers")) ? args : [...args, "--workers=1"];
      const child = spawn(process.execPath, [bin, ...own], {
        stdio: "inherit",
        env: { ...process.env, WAYGRAPH_BASE_URL: url, WAYGRAPH_BASE_URL_FORCED: "1", WAYGRAPH_NODE: hostOf(url), WAYGRAPH_FLOW_ONLY: flows.join(","), ...(claimed ? { WAYGRAPH_FLOW_CLAIM: claimUrl } : {}) },
      });
      child.on("error", () => resolve(1));
      child.on("exit", (code) => resolve(code ?? 1));
    });
  const codes = await Promise.all(plan.environments.filter((url) => (plan.order.get(url) ?? []).length > 0).map((url) => start(url, plan.order.get(url) ?? [], true)));
  server.close();
  // What plays alone, alone: after every environment is done.
  if (plan.alone.length && plan.environments[0]) codes.push(await start(plan.environments[0], plan.alone, false));
  process.exitCode = codes.some((c) => c !== 0) ? 1 : 0;
  return true;
}
