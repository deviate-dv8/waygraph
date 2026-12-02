// EngineConfig: which browser a flow launches when it opens its own, and how.
import type { BrowserType } from "@playwright/test";
import type { PageApi } from "./read/page-api.js";


/**
 * Resolves which `BrowserType` actually launches for a `mem`-only run (no
 * caller-supplied context) - `config.browsers[browserName]` if given,
 * otherwise the real `@playwright/test` export. Waygraph is deliberately
 * "just an opinionated Playwright" - it doesn't own browser automation
 * itself, so it shouldn't force every consumer onto the vanilla launcher.
 * A stealth-patched or otherwise customized launcher (e.g. `playwright-extra`
 * plus a stealth plugin) is a drop-in replacement for `chromium`/`firefox`/
 * `webkit` - same `.launch()` shape - so accepting one here costs nothing for
 * a consumer who never sets it.
 */
/** A browser extension to load: a known name (`"hoppscotch"`), a Chrome Web Store id, a path, or `{ id, sha256 }`. */
export type ExtensionSpec = string | { id?: string; path?: string; sha256?: string };


export async function resolveLauncher(
  browserName: "chromium" | "firefox" | "webkit",
  config: EngineConfig | undefined,
): Promise<BrowserType> {
  // Imported here, not at the top: a project's own install must be the first to load @playwright/test (two copies in
  // one process fail with "Requiring @playwright/test second time").
  return config?.browsers?.[browserName] ?? (await import("@playwright/test"))[browserName];
}


/** Configures how an Engine launches its own browser - only used by `Flow.run(mem)` (no context given); ignored by `Flow.run(context, mem)`, since that context is already launched. */
export interface EngineConfig {
  /** Default `true`, matching Playwright's own default. */
  headless?: boolean;
  /** Default `"chromium"`. */
  browserName?: "chromium" | "firefox" | "webkit";
  /** Milliseconds Playwright pauses before each operation - for watching a non-headless run with your own eyes, not for real runs. Default `0`. */
  slowMo?: number;
  /**
   * Overrides which `BrowserType` actually launches, per browser name -
   * default is the real `@playwright/test` export for whichever one
   * `browserName` picks. Accepts anything shaped like Playwright's own
   * `chromium`/`firefox`/`webkit` (same `.launch()` signature) - a
   * stealth-patched or otherwise customized launcher (e.g. `playwright-extra`
   * plus a stealth plugin) drops in here unmodified. Puppeteer is a
   * different `Page`/`BrowserContext` shape entirely and isn't supported by
   * this seam.
   * @example new Engine({ browsers: { chromium: stealthChromium } })
   */
  browsers?: Partial<Record<"chromium" | "firefox" | "webkit", BrowserType>>;
  /**
   * Playwright `recordVideo` - saves a `.webm` when the context closes.
   * Works headless. Lighter than a full clip-engine pipeline (no overlay/ffmpeg).
   * @example new Engine({ recordVideo: { dir: "./videos" } })
   */
  recordVideo?: { dir: string; size?: { width: number; height: number } };
  /** Chromium extensions to load: names, store ids or paths (see `extensions` in `waygraph.config.ts`). Default `WAYGRAPH_EXTENSIONS`. */
  extensions?: readonly ExtensionSpec[];
  /**
   * Every flow from this Engine fills missing keys from mem stubs, as `map({ memStub: true })` does for one flow.
   * @example new Engine({ memStub: true })
   */
  memStub?: boolean;
  /**
   * The app's API, for what a page's `read` asks it (`ctx.page.api(path, pick)`): where it is and how a request is signed
   * from the page's own session.
   * @example new Engine({ api: { baseUrl: "http://localhost:3091", headers: async (page) => ({ authorization: `Bearer ${await page.evaluate(() => localStorage.getItem("accessToken"))}` }) } })
   */
  api?: PageApi;
  /** Resolves relative `url`s in Nav Blocks when the Engine launches its own browser (a list: the first). Default `WAYGRAPH_BASE_URL`. */
  baseUrl?: string | readonly string[] | undefined;
}
