/**
 * Every error the engine throws, in one file, each with a stable code. When something breaks,
 * `grep WG_ the-error-you-saw` (or open this file and Ctrl-F the code) tells you exactly what
 * threw, why, and where to look - without re-explaining the engine to an AI every time.
 *
 * Convention: `WG_<AREA>_<WHAT>`. A code, once shipped, never changes meaning or gets reused for
 * something else - add a new one instead. Every thrown `WaygraphError` message starts with
 * `[CODE]`, so the code survives being copy-pasted out of a terminal/CI log on its own.
 */

export const WAYGRAPH_ERRORS = {
  WG_PREFLIGHT_MISSING_KEY: {
    where: "engine/run/run.ts - preflight()",
    means: "A Flow/chain needs a MemKey that mem.set() never received before run() started.",
    fix: "Pass --data / a mem.set() call for that key, or registerMemStub + --mem-stub for a fake value.",
  },
  WG_RUNGRAPH_MAX_STEPS: {
    where: "engine/run/run.ts - runGraph()",
    means: "A chain took more steps than maxSteps without reaching a Block with no .next() - almost always an unintended self-loop in branch()/next routing.",
    fix: "Check the Block(s) involved in the loop; raise maxSteps only if the loop is genuinely intended.",
  },
  WG_RUNGRAPH_NOT_TERMINAL: {
    where: "engine/run/run.ts - runGraph()",
    means: "A Block with no .next() resolved to a Checkpoint that wasn't in the caller's declared `terminals` set.",
    fix: "Add that Checkpoint to `terminals`, or fix the Block's resolve() - it landed somewhere the caller didn't expect.",
  },
  WG_MAP_WRONG_KIND: {
    where: "engine/flow/map-builder.ts - MapBuilder.gotoPage/gotoExternal/method()",
    means: "A Block passed to a MapBuilder step method doesn't carry the __waygraphKind a real defineNavBlock/definePageBlock/defineMethodBlock stamps - either the wrong factory was used, or the object was hand-rolled instead of going through one.",
    fix: "Use the factory the error names, or move this Block to the matching .gotoPage()/.method() call (an Expect Block goes in expect: [...]).",
  },
  WG_MAP_WRONG_SALT: {
    where: "engine/flow/map-builder.ts - MapBuilder.method()",
    means: "A Block passed to .method() isn't a real Method Block (missing __waygraphSalt).",
    fix: "Build it with defineMethodBlock; an Expect Block goes in a step's expect: [...], not in a step.",
  },
  WG_MAP_NO_INPUT: {
    where: "engine/flow/map-builder.ts - .flow(sub, { input })",
    means: "`.flow()` was given an input for a sub-flow that takes none (it has no `map({ input })`).",
    fix: "Declare the sub-flow's input with `map({ input: SomeKey })`, or drop `input` from the `.flow()` call.",
  },
  WG_MAP_REFUSED_NO_CHECKS: {
    where: "engine/flow/map-refused.ts - .refused(page, landing, traits)",
    means: "A refused step has no Traits, so nothing says what the app's refusal looks like: the step would assert nothing.",
    fix: "List what must hold when the app refuses: the URL it sends the person to, a message that shows, content that is gone (Trait.url, Trait.visible, Trait.absent, or your own Trait).",
  },
  WG_MAP_LANDS: {
    where: "engine/flow/map-builder.ts - .method/.gotoPage/.gotoExternal(Block, { lands })",
    means: "A step said which of its Block's outcomes the flow continues from (`lands`), and the Block resolved to another one - or `lands` names a Checkpoint the Block never resolves to.",
    fix: "If the other outcome is a real case, write a flow (or a .branch()) for it; otherwise fix the step before it (wrong data) or the Block's resolve.",
  },
  WG_PANES: {
    where: "engine/flow/panes.ts - map({ panes }), .in(pane)",
    means: "A flow's panes don't fit: a pane `with` one that isn't there (or that shares another's), an `as` on a pane that shares a context, a step in a pane the flow doesn't declare, or a pane that needs a context of its own in a browser that can't make one.",
    fix: "Name panes the flow declares; give `as` only to a pane with its own context; share a context with `with` where the browser has only one (a persistent context, as with extensions).",
  },
  WG_MAP_WRONG_ORIGIN: {
    where: "engine/flow/map-builder.ts - MapBuilder.gotoPage/gotoExternal()",
    means: "A Block's static `url` origin doesn't match what .gotoPage() (same-origin) or .gotoExternal() (cross-origin) expects, given this map()'s homeOrigin.",
    fix: "Use .gotoExternal() for a genuinely different origin, .gotoPage() for the app's own homeOrigin, or fix the Block's url.",
  },
  WG_MAP_FF_ALREADY_OPEN: {
    where: "engine/flow/map-builder.ts - MapBuilder.ffStart()",
    means: ".ffStart() was called while a previous .ffStart() window is still open.",
    fix: "Call .ffEnd() before opening another fast-forward window.",
  },
  WG_MAP_FF_EMPTY: {
    where: "engine/flow/map-builder.ts - MapBuilder.ffEnd()",
    means: ".ffEnd() closed a window with zero steps inside it.",
    fix: "Add at least one .gotoPage()/.method() inside the .ffStart()/.ffEnd() window.",
  },
  WG_EXPECT_CHANGED_PAGE: {
    where: "engine/run/read-only.ts - a step's expectations",
    means: "An expectation clicked, typed, navigated or otherwise acted on the page. Expectations only read and judge.",
    fix: "Make the action a step of its own (a Method Block) before the step whose expectation reads what it left.",
  },
  WG_EXPECT_SET_MEM: {
    where: "engine/run/expect.ts - a step's expectations",
    means: "An expectation set a mem key. Expectations only read; a step that records something sets it in its act.",
    fix: "Set the key in a Block's act (or with .set() in the flow), and let the expectation read it.",
  },
  WG_MAP_STEPS_END: {
    where: "engine/flow/map-builder.ts - steps()",
    means: "A part made with steps() was run, nested or branched as a flow: a part is steps a flow plays, not a flow.",
    fix: "Play it in a flow with .steps(part); a .branch() goes in the flow, after it.",
  },
  WG_MAP_FF_NOT_CLOSED: {
    where: "engine/flow/map-builder.ts - the flow, when first used",
    means: "The flow was used (run, listed, nested, branched) while a .ffStart() window was still open.",
    fix: "Close it with .ffEnd() after its last step.",
  },
  WG_MAP_FF_NOT_OPEN: {
    where: "engine/flow/map-builder.ts - MapBuilder.ffEnd()",
    means: ".ffEnd() was called with no matching .ffStart().",
    fix: "Remove the stray .ffEnd(), or add the .ffStart() it's meant to close.",
  },
  WG_GIVEN_FAILED: {
    where: "engine/flow/flow.ts - Flow.run, runner/play-steps.ts - a flow's `given` Block",
    means: "A precondition of the flow (`map({ given })`) couldn't be set up, so the flow was not played: the run is blocked, not failed.",
    fix: "Fix the seeding Block (its call, its verify) or the data it needs; the scenario itself was never judged.",
  },
  WG_MAP_EMPTY: {
    where: "engine/flow/map-builder.ts - the flow, when first used",
    means: "A map() with no steps was used as a flow.",
    fix: "Add at least one .gotoPage()/.gotoExternal()/.method().",
  },
  WG_MAP_BRANCH_NO_PRIOR_STEP: {
    where: "engine/flow/map-builder.ts - MapBuilder.branch()",
    means: ".branch() was called before any step existed to branch FROM.",
    fix: "Add a .gotoPage()/.gotoExternal()/.method() before .branch().",
  },
  WG_MAP_BRANCH_SHARED_SESSION_UNSUPPORTED: {
    where: "engine/flow/map-builder.ts - a .branch()-built Flow's run()",
    means: "run(mem, config) was called on a branched Flow - that convenience form always closes its own browser/page before the branch's tag is known, so the branch can never be reached.",
    fix: "Call run(context, mem[, options]) instead, keeping the same page across the branch.",
  },
  WG_BRANCH_REGRESSION_NO_BROWSER: {
    where: "engine/flow/branch-regression.ts - runBranchRegression()",
    means: "cloneSession is on (the default) but context.browser() returned null - a persistent context has no Browser to clone a new context from.",
    fix: "Pass { cloneSession: false } to run the single live path in this context instead.",
  },
  WG_COMPOSE_EMPTY: {
    where: "engine/block/compose.ts - composeBlock()",
    means: "composeBlock() was called with zero steps.",
    fix: "Pass at least one Block.",
  },
  WG_FASTFORWARD_EMPTY: {
    where: "engine/block/compose.ts - fastForwardComposeBlock()",
    means: "A fast-forward window was closed with zero steps inside it.",
    fix: "Add at least one Block between ffStart()/ffEnd() (or the equivalent Map builder call).",
  },
  WG_FLOW_BLOCK_NOT_FOUND: {
    where: "engine/block/block.ts - findBlock() (used by withBlockVerify/modBlockVerify)",
    means: "The Block name/index/reference given doesn't exist in this Flow (or chained Flows).",
    fix: "Check the name/index against flow.blocks() - it lists every Block this Flow actually has, tag-prefixed for branches.",
  },
  WG_MODVERIFY_FUNCTION_FORM: {
    where: "engine/block/block.ts - modVerify()",
    means: "modVerify() was called on a Block whose verify is a function (tag-driven), which has no fixed list to address an item into.",
    fix: "Use withVerify() to replace the whole verify instead.",
  },
  WG_MODVERIFY_NOT_FOUND: {
    where: "engine/block/block.ts - modVerify()",
    means: "The Trait name/index given doesn't exist in this Block's verify list.",
    fix: "Check the Block's actual verify list for the right name/index.",
  },
  WG_READ_MISSING: {
    where: "engine/read/read-page.ts - ReadPage.get()",
    means: "read.get(key) asked for a value the page did not show, or that no Read Block for this page reads.",
    fix: "Check read.has(key) first, or read.missing / read.notes for why; add the field to the page's Read Block.",
  },
  WG_READ_DUPLICATE: {
    where: "engine/read/read-block.ts - readCheckpoint()",
    means: "Two Read Blocks for the same page both read one key, so it has two answers.",
    fix: "Read each key in one Read Block per Checkpoint (an every-page Read Block counts for every Checkpoint).",
  },
  WG_STATE_NEEDED: {
    where: "engine/mem/state.ts - applyStates()",
    means: "A step landed on a page that `needs` a state (signed in) the run is not in.",
    fix: "Run the flow as an account that has the state (`map({ as })`), or put a step before it that sets it (`sets`).",
  },
  WG_MEM_READ_BEFORE_SET: {
    where: "engine/mem/mem.ts - MemPage.get()",
    means: "mem.get(key) was called for a key that was never mem.set() on this MemPage.",
    fix: "Set it first, or use mem.has(key) to check before an optional read.",
  },
} as const;

/**
 * The actual text every `throw new WaygraphError(...)` site uses - one named export per throw
 * site (several throw sites can share a `WAYGRAPH_ERRORS` code but always have their own distinct
 * message here, since the same code can legitimately fire from more than one spot with different
 * detail). Plain strings for a message with no runtime values; a function for one that needs them.
 * `grep MSG_ src/engine/errors.ts` finds every fixed string the engine can throw, in one place.
 */
export const MSG_PREFLIGHT_MISSING_KEY = (blockName: string, missingKeys: string) =>
  `preflight: MemPage is missing required key(s) before "${blockName}" can run: ${missingKeys}`;

export const MSG_RUNGRAPH_MAX_STEPS = (maxSteps: number) =>
  `runGraph: exceeded ${maxSteps} steps - check for an unintended self-loop`;

export const MSG_RUNGRAPH_NOT_TERMINAL = (blockName: string, state: string, terminals: string) =>
  `runGraph: "${blockName}" resolved to "${state}", which is not a registered terminal (expected one of: ${terminals})`;

export const MSG_FLOW_BLOCK_NOT_FOUND_BY_INDEX = (index: number, length: number) =>
  `Flow: no Block at index ${index} in this flow (has ${length})`;

export const MSG_FLOW_BLOCK_NOT_FOUND_BY_NAME = (blockName: string, names: string) =>
  `Flow: no Block named "${blockName}" in this flow (has: ${names})`;

export const MSG_MODVERIFY_FUNCTION_FORM = (blockName: string) =>
  `modVerify: "${blockName}" has a function-form verify, which has no fixed list to address into - ` +
  "use withVerify to replace it wholesale instead";

export const MSG_MODVERIFY_NOT_FOUND_BY_INDEX = (blockName: string, index: number, length: number) =>
  `modVerify: "${blockName}" has no verify trait at index ${index} (has ${length})`;

export const MSG_MODVERIFY_NOT_FOUND_BY_NAME = (blockName: string, name: string, names: string) =>
  `modVerify: "${blockName}" has no verify trait named "${name}" (has: ${names || "none"})`;

export const MSG_MAP_WRONG_KIND = (method: string, blockName: string, wanted: string, found: string) =>
  `Waygraph map: .${method}("${blockName}") requires a Block built with ${wanted} ` +
  `(found ${found} - a hand-built plain object doesn't count). This check is the whole point ` +
  "of the map() builder: only real Blocks from waygraph's own factories can enter a chain.";

export const MSG_MAP_WRONG_SALT = (method: string, blockName: string, wanted: string, found: string) =>
  `Waygraph map: .${method}("${blockName}") requires a Block built with ${wanted} ` +
  `(found ${found} - a hand-built plain object doesn't count). This check is the whole point ` +
  "of the map() builder: only real Blocks from waygraph's own factories can enter a chain.";

export const MSG_MAP_WRONG_ORIGIN_INTERNAL = (blockName: string, targetOrigin: string, wantOrigin: string) =>
  `Waygraph map: .gotoPage("${blockName}") targets ${targetOrigin}, which is NOT this map's ` +
  `home origin (${wantOrigin}) - use .gotoExternal() for a genuinely cross-origin destination.`;

export const MSG_MAP_WRONG_ORIGIN_EXTERNAL = (blockName: string, targetOrigin: string, wantOrigin: string) =>
  `Waygraph map: .gotoExternal("${blockName}") targets ${targetOrigin}, which IS this map's ` +
  `home origin (${wantOrigin}) - use .gotoPage() for an internal destination.`;

export const MSG_MAP_BRANCH_SHARED_SESSION_UNSUPPORTED =
  "Waygraph map: a .branch()-ed Flow can't run via run(mem, config) - that convenience form " +
  "always closes its own browser/page before a branch's tag is even known. Call " +
  "run(context, mem[, options]) instead, keeping the same page across the branch.";

export const MSG_MAP_FF_ALREADY_OPEN = (ffName: string) =>
  `Waygraph map: .ffStart() while already inside "${ffName}" - call .ffEnd() first`;

export const MSG_MAP_FF_NOT_OPEN = "Waygraph map: .ffEnd() with no open .ffStart()";

export const MSG_MAP_FF_EMPTY = (ffName: string) =>
  `Waygraph map: .ffEnd() for "${ffName}" has no steps - add .gotoPage/.method/… inside the window`;

export const MSG_EXPECT_CHANGED_PAGE = (action: string, step: string) =>
  `Waygraph expect: an expectation of "${step}" called ${action} - an expectation only reads; make the action a step of its own`;

export const MSG_EXPECT_SET_MEM = (key: string, step: string) =>
  `Waygraph expect: an expectation of "${step}" set mem key "${key}" - an expectation only reads; set it in a step's act`;

export const MSG_MAP_STEPS_END =
  "Waygraph map: a part made with steps() isn't a flow on its own - a flow plays it with .steps(part)";

export const MSG_MAP_METHOD_GOT_EXPECT = (blockName: string) =>
  `Waygraph map: .method("${blockName}") got an Expect Block - an expectation isn't a step of its own: list it in the ` +
  "step's expect: [...] (or in the Block's own expect).";

export const MSG_MAP_NO_INPUT = (firstStep: string) =>
  `Waygraph map: .flow(sub, { input }) - the sub-flow starting at "${firstStep}" takes no input (give it map({ input }))`;

export const MSG_MAP_LANDED_ELSEWHERE = (blockName: string, landed: string, lands: string) =>
  `Waygraph map: "${blockName}" landed on ${landed}, but this flow continues from ${lands} (lands: ${lands})`;

export const MSG_MAP_REFUSED_NO_CHECKS = (page: string) =>
  `Waygraph map: .refused(${page}, …) has no Traits - say what the app's refusal looks like (Trait.url, Trait.visible, Trait.absent, …)`;

export const MSG_MAP_LANDS_NOT_AN_OUTCOME = (blockName: string, lands: string, outcomes: readonly string[]) =>
  `Waygraph map: "${blockName}" never lands on ${lands} - its outcomes are ${outcomes.join(", ")}`;

export const MSG_MAP_BRANCH_NO_PRIOR_STEP =
  "Waygraph map: .branch() needs at least one prior step - nothing to branch from. " +
  "Add .gotoPage()/.gotoExternal()/.method() first.";

export const MSG_MAP_FF_NOT_CLOSED = (ffName: string) =>
  `Waygraph map: the flow's .ffStart("${ffName}") is still open - close it with .ffEnd() after its last step`;

export const MSG_GIVEN_FAILED = (block: string, why: string) =>
  `Waygraph given: the precondition "${block}" couldn't be set up (${why}) - the flow was not played, so it is blocked, not failed`;

export const MSG_MAP_EMPTY =
  "Waygraph map: a flow with zero steps - add at least one .gotoPage()/.gotoExternal()/.method()";

export const MSG_BRANCH_REGRESSION_NO_BROWSER =
  "Waygraph runBranchRegression: cloneSession needs context.browser() (a persistent context " +
  "has none) - pass { cloneSession: false } to run the single live path in this context instead.";

export const MSG_MEM_READ_BEFORE_SET = (keyName: string) => `MemPage: "${keyName}" read before it was set`;

export const MSG_READ_MISSING = (path: string, note?: string) =>
  `ReadPage: "${path}" was not shown on this page${note ? ` (${note})` : ""}`;

export const MSG_READ_DUPLICATE = (path: string, first: string, second: string) =>
  `Read Blocks "${first}" and "${second}" both read "${path}" on the same page`;

export const MSG_COMPOSE_EMPTY = (name: string) => `composeBlock: "${name}" needs at least one step`;

export const MSG_FASTFORWARD_EMPTY = (name: string) => `fastForwardComposeBlock: "${name}" needs at least one step`;




/** The code of a `WaygraphError`, e.g. `WG_PREFLIGHT_MISSING_KEY`. */
export type WaygraphErrorCode = keyof typeof WAYGRAPH_ERRORS;

/** A thrown engine error with a stable, greppable `.code` - see WAYGRAPH_ERRORS for the full list. */
export class WaygraphError extends Error {
  readonly code: WaygraphErrorCode;
  constructor(code: WaygraphErrorCode, message: string) {
    super(`[${code}] ${message}`);
    this.code = code;
    this.name = "WaygraphError";
  }
}


/** What went wrong, as text: an Error's message, or anything else as a string. */
export function messageOf(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
