import { test, expect } from "@playwright/test";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { join } from "node:path";

/** What Waygraph Studio reads beyond the graph: a page's refusal, refused steps, accounts' sessions, labels, regression sets, the project card. */

const exec = promisify(execFile);
const CLI = join(import.meta.dirname, "..", "..", "bin", "waygraph");
const fixtures = join(import.meta.dirname, "..", "fixtures");
const { CHROME_PATH: _c, CHROMIUM_PATH: _cc, ...env } = process.env;

const manifestOf = async (project: string, extra: Record<string, string> = {}) =>
  JSON.parse((await exec(process.execPath, [CLI, "manifest", join(fixtures, project)], { env: { ...env, ...extra }, maxBuffer: 20_000_000 })).stdout) as {
    project: { baseUrl?: string; baseUrls?: string[]; baseUrlFrom?: string; env?: { mode: string; files: string[] } };
    pages: { name: string; refused?: string[]; for?: string[] }[];
    flows: { exportName: string; baseUrl?: string; exclusive?: boolean; labels: string[]; leftOut?: string; refused?: { step: number; pages: string[]; landing: string }[]; settings: { overlay?: unknown } }[];
    accountDetails: { name: string; ttlMs?: number; stillIn?: { name: string; wants?: string }[] }[];
    labelList: { name: string; declared: boolean; count: number; description?: string }[];
    regression?: { sets: Record<string, { include?: string[]; exclude?: string[] }>; leftOut: Record<string, Record<string, string>> };
  };

test("the manifest says how a page refuses, which steps are refused, and the accounts", async () => {
  const m = await manifestOf("access");
  const admin = m.pages.find((p) => p.name === "admin-page");
  expect(admin?.for).toEqual(["admin"]);
  expect(admin?.refused).toEqual([expect.stringContaining("Not allowed")]);
  const refusedFlow = m.flows.find((f) => f.exportName === "plannerRefusedFlow");
  expect(refusedFlow?.refused).toEqual([{ step: 1, pages: ["Admin"], landing: "Admin" }]);
  expect(m.accountDetails.map((a) => a.name)).toEqual(["admin", "planner"]);
});

test("the manifest has the labels (declared or only carried), the regression sets and what each leaves out", async () => {
  const m = await manifestOf("regression");
  expect(m.labelList.map((l) => [l.name, l.declared, l.count])).toEqual([
    ["smoke", true, 2],
    ["empty-db", true, 1],
  ]);
  expect(m.regression?.sets["default"]).toEqual({ exclude: ["empty-db"] });
  expect(m.regression?.leftOut["default"]).toEqual({ dbFlow: "empty-db" });
  expect(m.regression?.leftOut["smoke-only"]).toEqual({ dbFlow: "empty-db", plainFlow: "not in smoke" });
  expect(m.project.env?.mode).toBeTruthy();
});

test("the manifest names the environments of a baseUrl list and a flow's pin", async () => {
  const m = await manifestOf("pool", { POOL_URLS: "http://a.test,http://b.test", POOL_PIN: "http://b.test", POOL_EXCLUSIVE: "1" });
  expect(m.project.baseUrl).toBe("http://a.test");
  expect(m.project.baseUrls).toEqual(["http://a.test", "http://b.test"]);
  expect(m.flows.find((f) => f.exportName === "cleanFlow")).toMatchObject({ baseUrl: "http://b.test", exclusive: true });
  expect(m.flows.find((f) => f.exportName === "aFlow")?.baseUrl).toBeUndefined();
});
