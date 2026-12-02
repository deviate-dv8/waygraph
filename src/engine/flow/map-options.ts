// The options of `engine.map({ … })` and of `.flow(sub, { … })`.
import type { DemoPace } from "../stub/pace.js";
import type { HighlightStyleDefaults } from "../stub/ring.js";
import type { MemKey } from "../mem/mem.js";
import type { GivenGroup } from "./given.js";
import type { SomeDefinedBlock } from "../block/some-block.js";
import type { Account } from "./account.js";
import type { World } from "./world.js";
import type { Device } from "./device.js";
import type { Pane } from "./panes.js";

/** Flow-level settings for `engine.map({ … })`: `memStub`, `sessionReset`, `expectedFailure`, `demoPace`, `highlightStyle`, `homeOrigin`. */
/** The parts of a demo's overlay that can be left out. */
export interface OverlaySettings {
  /** The title at the top. */
  banner?: boolean;
  /** The step panel (the step, Next, the progress). Without it the demo moves on by itself, slides show as captions, and a failed step still shows its panel. */
  panel?: boolean;
  /** What each step checked: the rings on the elements its checks looked at, and the card of what was expected and what the page now shows. */
  checks?: boolean;
  /** The checklist docks (`ctx.ui.todos`). */
  todos?: boolean;
  /** The HTTP calls on a step's card (and the modal each one opens). */
  calls?: boolean;
}

/** What a flow says about itself: shown in the flow list, the demo's opening, the run log and Studio, and what `--label` picks by. */
export interface FlowMeta<Label extends string = string> {
  /** The scenario in a line, in the QA's words: "Sign in with a valid account". */
  title?: string;
  /** What it proves and why it matters, a sentence or two: the demo's opening slide reads it. */
  description?: string;
  /** Groups it belongs to (`auth`, `smoke`); the config's `labels` globs add more. `waygraph test --label auth` runs them. */
  labels?: readonly Label[];
  /** The ticket or requirement it covers (`QA-142`). */
  ticket?: string;
  /** Who looks after it. */
  owner?: string;
  /**
   * Where a recording of it (`--video`) is saved: one key under the video folder, like an object key, with the tokens `{flow}`,
   * `{title}`, `{label}` (its first), `{date}`, `{time}` and `{pane}`; the last part is the file's name (the extension is added),
   * a name already taken gets `-2`. Without it, a random name in the video folder.
   * @example video: "auth/{label}/{title}-{date}"
   */
  video?: string;
}

export interface MapBuilderOptions<Label extends string = string, Url extends string = string> extends FlowMeta<Label> {
  /**
   * Pins this flow to one of the config's environments (`baseUrl: [a, b, …]`): it runs only there, and alone on it when `exclusive`. Run
   * on its own it goes there instead of the default (the first). Typed from the config's list.
   * @example baseUrl: "http://env-d:3000"
   */
  baseUrl?: Url;
  /** Which parts of the demo's overlay this flow shows, over the config's `overlay` (each on unless set `false`; `true` shows what the config hides). @example overlay: { calls: false } */
  overlay?: OverlaySettings;
  /**
   * This project's own origin (e.g. `"https://app.example.com"`) - enables
   * `.gotoPage()`/`.gotoExternal()`'s origin check against a Block's static
   * `url`. Omit to skip that check entirely (still fully kind-checked either
   * way; only the internal/external origin distinction is opt-in).
   */
  homeOrigin?: string;
  /**
   * The preconditions: Blocks that make what the scenario needs (a tenant, a record in the state it must be in), played
   * before the first step. A Block with an `undo` is put back after the flow, last given first. A given that fails blocks
   * the flow (WG_GIVEN_FAILED): it was not played, so it neither passed nor failed.
   * @example given: [SeedTenant, SeedPendingRequest] · given: [signedUpTenant] (a group made with `engine.given`)
   */
  given?: readonly (SomeDefinedBlock | GivenGroup)[];
  /** Fill missing `requires` keys from `registerMemStub` when the flow runs. */
  memStub?: boolean;
  /**
   * `false`: run each step's `verify` but none of its expectations (the Blocks' `expect` and the steps'): a setup flow
   * nobody is judging. `--no-expect` does the same for one run.
   */
  expect?: false;
  /**
   * This flow wants a fresh browser session (cookies and storage cleared) when it runs after another one, in a CLI chain
   * (`waygraph run "a then b"`) or nested with `.flow(sub)`: a second user signing in, a logged-out check.
   */
  sessionReset?: boolean;
  /** Marks a flow that is supposed to throw, with the reason shown in the demo. */
  expectedFailure?: string;
  /** Default demo pace for the whole flow. */
  demoPace?: DemoPace;
  /** Default ring tone, size and weight for the whole flow. */
  highlightStyle?: HighlightStyleDefaults;
  /**
   * Run as this account (`account(name, { signIn })`): the flow starts signed in, from the session kept since the
   * account's first sign-in in this process, or by signing in now.
   * @example engine.map({ as: Planner }).gotoPage(NavEquipmentBlock)
   */
  as?: Account;
  /**
   * The MemKey this flow takes as its input: one flow for many cases. Its first step requires it; `--input`
   * (JSON or `@file`) gives it on the command line - an array plays the flow once per item - as do `--data`, a mem stub
   * and `.flow(sub, { input })`.
   * @example engine.map({ input: ApiCase }).gotoExternal(NavHoppscotchRestBlock).method(LoadCaseBlock)…
   */
  input?: MemKey<unknown>;
  /**
   * The device this flow plays on, over the config's `device` (default desktop): `"mobile"`, `"tablet"`, or its parts
   * (`{ preset: "mobile", orientation: "landscape" }`, `{ width: 1600, height: 900 }`). `run`, `demo` and `waygraph test
   * --flows` play it at that size; a phone or tablet layout and touch come from the browser the run started with (the
   * config's `device`), since a browser can't switch them midway.
   * @example engine.map({ device: { preset: "tablet", orientation: "landscape" } })
   */
  device?: Device;
  /**
   * Under `waygraph test --flows`, run this flow alone, after every other flow: it changes data others read (a bulk
   * delete, a settings change), or it needs the app to itself.
   */
  exclusive?: boolean;
  /**
   * The time zone the flow runs in (an IANA name): the page's clock and dates follow it; put back when the flow ends.
   * Chromium.
   * @example engine.map({ timezone: "Asia/Tokyo" })
   */
  timezone?: string;
  /**
   * The network the flow runs on: `throttle` (`"offline"`, `"slow-3g"`, `"fast-3g"`, or latency and throughput;
   * Chromium) and `faults` (requests that fail or are slow on purpose). Applied when the flow starts, put back when it
   * ends, pass or fail.
   * @example engine.map({ network: { faults: [{ url: "**\/api/orders", status: 500 }] } })
   */
  network?: World["network"];
  /**
   * The flow's panes: pages side by side, each in its own browser context (its own account and device) or sharing
   * another's (`with`). `.in(pane)` says which one the next steps act in; panes share the flow's mem.
   * @example engine.map({ panes: [Planner_, Admin_] })   // const Admin_ = pane("admin", { as: Admin, device: "tablet" })
   * @example engine.map({ panes: [App, Mail] })           // const Mail = pane("mail", { with: App })
   */
  panes?: readonly Pane[];
}

/** What `.flow()` takes for the sub-flow it runs inline. */
export interface MapFlowOpts {
  /** Clear cookies and storage right before the sub-flow, e.g. to start a second user fresh. Defaults to the sub-flow's own `sessionReset`. */
  reset?: boolean;
  /** The sub-flow's input (it declares `map({ input })`): set right before its first step. */
  input?: unknown;
}
