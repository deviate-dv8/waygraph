// `waygraph test --flows`: every flow the project exports is a Playwright test, so parallel workers, retries, video,
// traces and the HTML / JSON reports come from Playwright with nothing to write. Loaded by flows.spec.ts (every flow
// but the exclusive ones, in parallel) and flows-exclusive.spec.ts (map({ exclusive: true }) flows, one at a time,
// after the rest - see runtime/playwright-config.ts).
import { test } from "@playwright/test";
import { relative } from "node:path";
import type { Checkpoint } from "../../engine/checkpoint/checkpoint.js";
import { envFlag, envString } from "../../engine/env.js";
import type { Flow } from "../../engine/flow/flow.js";
import { MemPage, type MemKey } from "../../engine/mem/mem.js";
import { seedMemStub } from "../../engine/mem/mem-stub.js";
import { importFresh, isFlowLike, walkDir } from "../../manifest/scan.js";
import { installRunLog } from "../../runtime/run-log.js";
import { accountSigningIn } from "../../engine/flow/account.js";
import { inRun, recordMem } from "../../engine/run/events.js";
import { flowLabels, labelDeps, normalizeLabels } from "../../manifest/labels.js";
import { chooseSet, leftOutOf } from "../../manifest/regression.js";
import { loadWaygraphConfig } from "../../runtime/waygraph-config.js";
import { pattern } from "../../runtime/playwright-config.js";
import { flowRanks, flowWaits } from "../../runner/label-order.js";
import { outcomeOf, settle, waitForFlows } from "../../runner/gate.js";

/** Every key a flow's Blocks require, each once. */
function requiredKeys(flow: Flow<Checkpoint<string>>): MemKey<unknown>[] {
  return [...new Map(flow.blocks().flatMap((info) => info.block.requires ?? []).map((k) => [k.name, k])).values()];
}

/** The keys a flow needs that nothing will give it in a test (no mem stub): it is skipped, saying which. */
function unsupplied(flow: Flow<Checkpoint<string>>, mem: MemPage): string[] {
  const names = new Set<string>();
  for (const info of flow.blocks()) for (const k of info.block.requires ?? []) if (!mem.has(k)) names.add(k.name);
  return [...names];
}

/**
 * Whether a flow opens its own page, so it can run on its own: its first step navigates by URL, signs an account in,
 * or calls an API (a fast-forward step: its own first step). A flow that starts on a page it doesn't open is an episode
 * that runs after another flow (in a chain, or nested with `.flow()`).
 */
function opensItsPage(block: object): boolean {
  const b = block as {
    name: string;
    __waygraphKind?: string;
    __waygraphNavClick?: unknown;
    __waygraphPageDeepLink?: boolean;
    steps?: () => { block: object }[];
  };
  // A Nav goes by URL or by a click; a Page hub navigates when it has either. The URL may be a function of mem.
  const navigates = b.__waygraphKind === "nav" || (b.__waygraphKind === "page" && b.__waygraphPageDeepLink === true);
  if ((navigates && b.__waygraphNavClick === undefined) || b.__waygraphKind === "api" || b.name.startsWith("sign-in-as-")) return true;
  const inner = typeof b.steps === "function" ? b.steps()[0] : undefined;
  return inner ? opensItsPage(inner.block) : false;
}

/** An export that runs and lists its Blocks: a flow `map()` built. */
function isFlow(value: unknown): value is Flow<Checkpoint<string>> {
  return isFlowLike(value);
}

/** A flow the project exports, with where it comes from and the labels it carries. */
interface Found {
  flow: Flow<Checkpoint<string>>;
  file: string;
  exportName: string;
  key: string;
  own: string[];
}

const blocked = new Set<string>();

/** Registers one test per exported flow: the exclusive ones, or every other one. */
export async function registerFlowTests(exclusive: boolean): Promise<void> {
  installRunLog();
  const projectDir = envString("WAYGRAPH_PROJECT_DIR") ?? process.cwd();
  const config = await loadWaygraphConfig(projectDir);
  const labels = normalizeLabels(config?.labels);
  // The full run (nothing picked, no --all) plays the regression set: flows it leaves out show as skipped, with how to run them.
  const fullRun = envString("WAYGRAPH_TEST_GREP") === undefined && !envFlag("WAYGRAPH_ALL_FLOWS");
  const list = (name: "WAYGRAPH_INCLUDE" | "WAYGRAPH_EXCLUDE") => (envString(name) ?? "").split(",").filter(Boolean);
  const set = fullRun ? chooseSet(config?.regression, envString("WAYGRAPH_REGRESSION"), { include: list("WAYGRAPH_INCLUDE"), exclude: list("WAYGRAPH_EXCLUDE") }) : undefined;
  // A pool's runner plays only the flows its environment was given (`rel#name`, comma separated).
  const only = envString("WAYGRAPH_FLOW_ONLY")?.split(",").filter(Boolean);
  const gate = envString("WAYGRAPH_GATE_DIR");
  const found: Found[] = [];
  for (const file of walkDir(projectDir, /\.flow\.ts$/)) {
    const mod = await importFresh(file);
    for (const [exportName, value] of Object.entries(mod)) {
      if (!isFlow(value)) continue;
      const rel = relative(projectDir, file);
      found.push({ flow: value, file: rel, exportName, key: `${rel}#${exportName}`, own: flowLabels(value.meta?.labels, labels, rel, exportName) });
    }
  }
  // Flows that wait for others (`after` on their labels) play after them: the order they are registered in is the order Playwright
  // starts them, so what a flow waits for has started, or ended, before it does. Only flows this run plays count.
  const grep = envString("WAYGRAPH_TEST_GREP");
  const grepInvert = envString("WAYGRAPH_TEST_GREP_INVERT");
  const picked = ({ file, exportName, own }: Found) => {
    const text = `${file} › ${exportName} ${own.map((label) => `@${label}`).join(" ")}`;
    return (grep === undefined || pattern(grep).test(text)) && (grepInvert === undefined || !pattern(grepInvert).test(text));
  };
  const playing = found.filter((f) => leftOutOf(set, f.own) === undefined && picked(f));
  const waits = flowWaits(playing.map((f) => ({ key: f.key, labels: f.own })), labelDeps(config?.labels));
  const ranks = flowRanks(playing.map((f) => ({ key: f.key, labels: f.own })), waits);
  const ordered = [...found].sort((a, b) => (ranks.get(a.key) ?? 0) - (ranks.get(b.key) ?? 0));
  const byTitle = new Map<string, string>();
  for (const { flow, file, exportName, key, own } of ordered) {
      if ((flow.exclusive === true) !== exclusive) continue;
      if (only && !only.includes(key)) continue;
      // Its labels are its tags (@auth): --label picks them, and Playwright's UI and reports filter by them.
      const tag = own.map((label) => `@${label}`);
      const leftOut = leftOutOf(set, own);
      const title = `${file} › ${exportName}`;
      byTitle.set(title, key);
      test(title, { tag }, async ({ page, context }, testInfo) => {
        test.skip(leftOut !== undefined, `left out of the full run (${leftOut}): run it with -g ${exportName}, its label with --label, or everything with --all`);
        const first = flow.blocks()[0];
        test.skip(!!first && !opensItsPage(first.block), `starts on a page it doesn't open (${first?.name}): it runs after another flow - chain it, or start it with a gotoPage`);
        // A pool's runner: the flow is played by the first environment to ask for it.
        const claimUrl = envString("WAYGRAPH_FLOW_CLAIM");
        if (claimUrl) {
          const asked = await fetch(`${claimUrl}?${new URLSearchParams({ env: envString("WAYGRAPH_BASE_URL") ?? "", flow: key })}`).then((r) => r.text(), () => "yes");
          test.skip(asked !== "yes", "played by another environment");
        }
        // A flow that follows others waits until they have ended, and isn't played when one of them didn't pass. The wait isn't
        // the flow's own time: its timeout is given back.
        const following = waits.get(key) ?? [];
        if (gate && following.length) {
          const budget = testInfo.timeout;
          const from = Date.now();
          test.setTimeout(0);
          const failed = await waitForFlows(gate, following);
          test.setTimeout(budget === 0 ? 0 : budget + (Date.now() - from));
          if (failed !== undefined) blocked.add(key);
          test.skip(failed !== undefined, `not played: ${failed} did not pass (it is waited for by this flow's label)`);
        }
        const mem = new MemPage();
        // An account's sign-in flow signs in as its person; the rest from stubs.
        accountSigningIn(flow)?.mem?.(mem);
        if (flow.memStub) seedMemStub(mem, flow);
        const missing = unsupplied(flow, mem);
        test.skip(missing.length > 0, `needs ${missing.join(", ")}: register a mem stub (and map({ memStub: true })), or run it with --data`);
        if (flow.device) await page.setViewportSize(flow.device.viewport);
        // The run log names the flow (a flow doesn't know its own export name, its file does) and records the data it
        // was seeded with, so Waygraph Studio's Run again and --replay play it with the same.
        const seeded = Object.fromEntries(requiredKeys(flow).filter((k) => mem.has(k)).map((k) => [k.name, mem.get(k)]));
        const play = () =>
          inRun(exportName, () => {
            recordMem(0, exportName, seeded, flow.meta);
            return flow.run(context, mem, { page });
          });
        if (flow.expectedFailureReason) {
          // Meant to fail (map({ expectedFailure })): ending on its failure branch or throwing both pass.
          try {
            await play();
          } catch {
            test.info().annotations.push({ type: "expected failure", description: flow.expectedFailureReason });
          }
          return;
        }
        await play();
      });
  }
  // However a flow ends (it passed, threw, timed out, was skipped), the flows waiting for it are told: the first result counts, so a
  // retry never un-blocks what its first attempt blocked (and no worker waits for a retry queued behind the flows that wait for it).
  if (gate) {
    test.afterEach(({}, testInfo) => {
      const key = byTitle.get(testInfo.title);
      if (key === undefined || outcomeOf(gate, key) !== undefined) return;
      if (testInfo.annotations.some((a) => a.type === "skip" && a.description === "played by another environment")) return;
      const status = testInfo.status;
      settle(gate, key, blocked.has(key) ? "blocked" : status === "passed" ? "passed" : status === "skipped" ? "skipped" : "failed");
    });
  }
}
