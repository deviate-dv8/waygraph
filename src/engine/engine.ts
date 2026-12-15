// Where authoring starts. Blocks (block/) are steps between Checkpoints (checkpoint/); `engine.map()` chains them into a
// Flow (flow/), checking each step's kind; `flow.run()` plays it Block by Block through runGraph (run/), with Playwright.
// An Engine carries the config every flow it builds shares: how to launch a browser, and the defaults its flows take.
import type { Start } from "./checkpoint/checkpoint.js";
import type { EngineConfig } from "./config.js";
import { buildFlow, withSettings } from "./flow/flow.js";
import { MapBuilder } from "./flow/map-builder.js";
import { withoutRequire } from "./flow/map-steps.js";
import type { MemKey } from "./mem/mem.js";
import type { SomeBlock, SomeDefinedBlock } from "./block/some-block.js";
import { flattenGiven, givenGroup, givenSteps, type GivenGroup } from "./flow/given.js";
import type { MapBuilderOptions } from "./flow/map-options.js";
import { panesRecord, type Pane } from "./flow/panes.js";
import { setPageApi } from "./read/page-api.js";

/**
 * Holds engine-level configuration shared across every flow defined from it -
 * for now, just how to launch a browser when a Flow owns its own
 * (`headless`/`browserName`/`slowMo`); traits/interstitials/watchers land here
 * in a later change.
 * @example const engine = new Engine({ headless: false, slowMo: 250 });
 */
export class Engine<Label extends string = string, Url extends string = string> {
  /** How flows from this engine launch their own browser, and the defaults its flows take (memStub). */
  constructor(readonly config: EngineConfig & { labels?: readonly (Label | { name: Label; after?: NoInfer<Label> | readonly NoInfer<Label>[] })[]; baseUrl?: Url | readonly Url[] | undefined } = {}) {
    setPageApi(config.api);
  }

  /**
   * A named list of preconditions, reused by every flow that needs them: `given: [signedUpTenant]`. It holds Given Blocks
   * (or API Blocks, Methods, other groups); played in order, a Block named twice plays once. Shown in Studio by its name.
   * @example export const signedUpTenant = engine.given("signed-up-tenant", [SeedTenant, SeedProject]);
   */
  given(name: string, items: readonly (SomeDefinedBlock | GivenGroup)[]): GivenGroup {
    return givenGroup(name, items as readonly (SomeBlock | GivenGroup)[]);
  }

  /**
   * Builds a flow, one kind-checked step at a time - see {@link MapBuilder}. Real, direct request this responds to: pia/zsign's
   * own agents kept hand-editing/hand-composing Blocks into ad hoc shapes
   * ("locks" convention tried, still got broken) - `map()` forces every step
   * through this Engine's own `define*Block` factories (checked by the same
   * `__waygraphKind`/`__waygraphSalt` runtime markers `graph.ts`/`map-check.ts`
   * already trust), so a hand-rolled plain-object Block can never silently
   * pass as a real navigation/assertion/method step. `homeOrigin`, if given,
   * also gates `.gotoPage()`/`.gotoExternal()` against each Nav/Page Block's
   * own static `url` (skipped, honestly, for click-based/dynamic nav - not
   * statically checkable, same limitation `map-check.ts` already documents).
   * @example
   * const flow = engine.map({ homeOrigin: "https://app.example.com" })
   *   .gotoPage(NavHomeBlock)
   *   .gotoExternal(NavMailpitBlock)
   */
  map<P extends Pane>(options: MapBuilderOptions<Label, Url> & { panes: readonly P[] }): MapBuilder<Start, P["name"]>;
  map(options?: MapBuilderOptions<Label, Url>): MapBuilder<Start>;
  map(options?: MapBuilderOptions<Label, Url>): MapBuilder<Start> {
    // The engine's memStub is every flow's default; a map() may still turn it off.
    const { homeOrigin, panes, given: givenList, ...rest } = { ...(this.config.memStub ? { memStub: true } : {}), ...options };
    const settings = { ...rest, ...(panes ? { panes: panesRecord(panes) } : {}), ...(givenList ? { given: flattenGiven(givenList as readonly (SomeBlock | GivenGroup)[]) } : {}) };
    return MapBuilder.begin((builtSteps, flowSettings) => {
      let steps = builtSteps;
      const { given, undo } = givenSteps(flowSettings.given ?? []);
      // What the givens set is no longer something the run must supply.
      const provided = given.flatMap((g) => (g as { __waygraphProvides?: readonly MemKey<unknown>[] }).__waygraphProvides ?? []);
      steps = steps.map((s) => provided.reduce((b, key) => withoutRequire(b, key), s));
      return withSettings(buildFlow(steps, this.config, [...(flowSettings.finally ?? []), ...undo], given), flowSettings);
    }, settings, homeOrigin);
  }
}

/**
 * Standalone convenience for `new Engine(config).map(options)` - use this
 * when a call site doesn't otherwise need its own `Engine` instance (no
 * shared `headless`/`slowMo` across several flows).
 * @example const flow = map({ homeOrigin: "https://app.example.com" }).gotoPage(NavHomeBlock);
 */
export function map<P extends Pane>(options: MapBuilderOptions & EngineConfig & { panes: readonly P[] }): MapBuilder<Start, P["name"]>;
export function map(options?: MapBuilderOptions & EngineConfig): MapBuilder<Start>;
export function map(options?: MapBuilderOptions & EngineConfig): MapBuilder<Start> {
  const { labels: _flowLabels, ...config } = options ?? {};
  return new Engine(config).map(options);
}
