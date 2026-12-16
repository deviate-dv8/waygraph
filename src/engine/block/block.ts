// A Block: one step on a page. Its instruction acts, observes, resolves to a Checkpoint and verifies it; the helpers
// below build, decorate and route Blocks.
import { mark } from "./mark.js";
import type { Page } from "@playwright/test";
import type { Checkpoint } from "../checkpoint/checkpoint.js";
import {
    MSG_FLOW_BLOCK_NOT_FOUND_BY_INDEX,
    MSG_FLOW_BLOCK_NOT_FOUND_BY_NAME,
    MSG_MODVERIFY_FUNCTION_FORM,
    MSG_MODVERIFY_NOT_FOUND_BY_INDEX,
    MSG_MODVERIFY_NOT_FOUND_BY_NAME,
    WaygraphError,
} from "../errors.js";
import type { MemKey } from "../mem/mem.js";
import { MemPage } from "../mem/mem.js";
import type { StubLifecycleFn } from "../stub/stub.js";
import type { SomeBlock, SomeInstruction } from "./some-block.js";
import type { Trait } from "../trait/trait.js";
import type { ActionPage, WaygraphInstanceOption } from "./action-page.js";

/**
 * The four-phase pipeline every Block runs. Most Blocks only need `act` + a
 * one-line `resolve` - add `observe` only once a Block genuinely branches, add
 * `verify` only once you want to confirm the reached state, not just classify it.
 */
export interface Instruction<
  In extends Checkpoint<string>,
  Out extends Checkpoint<string>,
  Observed = void,
> {
  /** Drives the browser only, this tab only. Never touches `context` - see `observe` for that. */
  act(page: Page, input: In, mem: MemPage): Promise<void>;
  /**
   * Optional. Runs once, right before `act` starts - confirms the page is
   * still in the state this Block is about to assume, before touching it.
   * `verify` only ever confirms what a Block ITSELF just did; nothing
   * previously checked whether the page is STILL there by the time the
   * NEXT Block starts (a redirect, a popup, a session timeout between two
   * Blocks - the gap `verify` alone can't see, since it only ever runs
   * right after the PREVIOUS Block's own resolve, not right before THIS
   * one's act). A function form picks different checks per incoming `In`,
   * same as `verify` does per resolved `Out`.
   * @example precondition: [Trait.visible("#checkout-form")]
   */
  precondition?: Trait[] | ((input: In) => Trait[]);
  /**
   * Optional. Gathers evidence for `resolve` to classify, runs assertions,
   * writes memory - the only phase allowed to look at the DOM before a
   * decision is made, or open a second tab via `page.context()`.
   */
  observe?(page: Page, mem: MemPage): Promise<Observed>;
  /**
   * Mandatory, pure. Its only parameter is the evidence `observe` handed it -
   * no `page`, no `mem` in scope, not by convention but because they're
   * missing from the signature. Reproducible from `observed` alone.
   */
  resolve(observed: Observed): Out | Promise<Out>;
  /**
   * Optional. Runs once, only after `resolve` has already decided `Out` -
   * confirms or fails loud, can never redirect what was decided. A function
   * form picks different checks per branch (a failed login shouldn't be
   * checked against "reached the dashboard"); see {@link Block.withVerify} and
   * {@link Block.modVerify} for changing this from outside the Block's own file.
   */
  verify?: Trait[] | ((out: Out) => Trait[]);
  /**
   * The demo's narration before the step, written by `Block.stubBefore((ctx) => ...)` where a flow uses the Block (stubs
   * chained there add up). Not something to set in a Block's definition: Blocks carry no narration.
   */
  stubBefore?: StubLifecycleFn<Out>;
  /** After the step lands; written by `Block.stub((ctx) => ...)`. */
  stubAfter?: StubLifecycleFn<Out>;
  /** When the step fails, before the failure panel; written by `Block.stubOnError((ctx) => ...)`. */
  stubOnError?: StubLifecycleFn<Out>;
}

/**
 * A Block wraps one instruction. Its Observed type is an internal detail, erased here.
 * `next` is optional routing attached by `branch()` - unset on a plain or
 * `connect()`-composed Block, meaning "terminal after one step" (today's behavior,
 * unchanged). Returning the Block itself from `next` is a self-loop. `requires` is
 * MemKeys this Block's `act` reads from `mem` and needs already set - declaring it
 * lets `preflight()` catch a missing value before any browser action runs, instead
 * of failing loud deep inside `act` after several real steps already happened.
 *
 * `withVerify`/`modVerify`/`modVerifyAll` are optional - present (and discoverable
 * by typing `someBlock.`) on any Block built via `defineBlock()`, absent on a raw
 * object literal (which is still a perfectly valid Block, e.g. every test fixture
 * in this codebase). They delegate to the identically-named free functions - same
 * logic, chainable as methods for the common case, still callable as
 * `withVerify(block, ...)` for a block that doesn't have them attached.
 */
export interface Block<In extends Checkpoint<string>, Out extends Checkpoint<string>> {
  /** A short, stable label - shows up in every error this Block can produce ("Y: check X didn't pass"). */
  name: string;
  /**
   * A human-readable sentence describing what this Block actually tests or
   * does - "the outsider case: a user outside a request's audience is
   * denied its detail page," not a restatement of the code. Purely
   * additive, optional narration for a human watching a run (demo
   * tooling shows it before the Block runs) - never read by
   * `runGraph`/`connect`/anything that decides behavior. A Block with none
   * just shows its `name` instead.
   */
  description?: string;
  /** The act/observe/resolve/verify pipeline itself. See {@link Instruction}. */
  instruction: Instruction<In, Out, unknown>;
  /**
   * Routing attached by {@link branch}. Unset on a plain or `connect()`-composed
   * Block, meaning "terminal after one step". Returning the Block itself is a
   * self-loop - see `runGraph`'s `maxSteps` for the safety net that needs.
   */
  next?(checkpoint: Out): SomeBlock | null | undefined;
  /**
   * `branch()`'s routing table as plain, readable data - Checkpoint tag ->
   * target Block's `.name` (`null` for a terminal tag) - alongside {@link next}
   * itself, which stays the actual runtime dispatch. `next` is an opaque
   * closure a graph-introspection tool can't read; this is `next`'s own
   * routing decisions exposed as data instead, purely additive and never
   * consulted by `runGraph`/`connect` - it exists only for tools like
   * `Flow`'s inspection method (and, eventually, `toMermaid`) to walk without
   * executing anything. A route back to the Block itself (a self-loop) maps
   * to that same Block's own name, not `null`.
   */
  routes?: Readonly<Record<string, string | null>>;
  /**
   * MemKeys this Block's `act` reads from `mem` and needs already set.
   * Declaring it lets {@link preflight} (built into `runGraph`) catch a missing
   * value before any browser action runs, instead of failing loud deep inside
   * `act`.
   * @example requires: [LoginCreds.key]
   */
  requires?: readonly MemKey<unknown>[];
  /**
   * Demo pacing for this Block (the `{ pace }` step option).
   * Demo/step only - `runGraph` ignores. Prefer `fastForwardComposeBlock` for blitz.
   */
  demoPace?: import("../stub/pace.js").DemoPace;
  /**
   * Optional. When this Block's real choices depend on the live page
   * (which of several items to add to cart, which of several rows to
   * open) rather than being knowable ahead of time, this returns one
   * option per live choice - `waygraph auto` lists one menu row per
   * option (via `label`) instead of a single generic edge, and seeds
   * `mem.set(option.key, option.value)` before this Block's own `act()`
   * runs when a row is picked. Purely additive tooling data - `runGraph`/
   * `connect`/anything that decides behavior never consults it; a Block
   * without it behaves exactly as before.
   * @example instanceOptions: (page) => collectInventoryItems(page).then((items) => items.map((it) => ({ id: it.id, label: `Add "${it.name}" to cart`, key: SelectedItem.key, value: it })))
   */
  instanceOptions?(page: Page): Promise<readonly WaygraphInstanceOption[]>;
  /**
   * Replaces this Block's whole `verify` list - the only way to clear it to
   * empty (the "I only care that I navigated this far" case) or go from no
   * verify to some. For tweaking one existing check without restating the
   * rest, use {@link Block.modVerify} instead.
   * @example LoginBlock.withVerify([])              // navigation-only, no DOM confirmation
   * @example LoginBlock.withVerify([urlMatches(/dashboard/)])
   */
  withVerify?(verify: Trait[] | ((out: Out) => Trait[])): Block<In, Out>;
  /**
   * Replaces one existing Trait in this Block's `verify` list, by its `name`
   * (recommended) or numeric index, leaving every other check untouched - the
   * v1/v2/legacy-app case, where one check needs a different selector but the
   * rest of the Block is identical. Throws loud if the name/index doesn't
   * exist - use {@link Block.withVerify} if there's nothing there yet to replace.
   * @example LoginBlock.modVerify("url-matches", urlMatches(/dashboard\.html/))
   */
  modVerify?(nameOrIndex: string | number, newCheck: Trait["check"] | Trait): Block<In, Out>;
  /**
   * {@link Block.modVerify}, but for several named checks in one call - a v2
   * variant that differs in five ways from v1 shouldn't need five nested calls.
   * @example LoginBlock.modVerifyAll({ "url-matches": urlMatches(/v2/), "cart-badge": textEquals(".badge-v2", "1") })
   */
  modVerifyAll?(patches: Record<string, Trait["check"] | Trait>): Block<In, Out>;
}

/**
 * A Block guaranteed to have `withVerify`/`modVerify`/`modVerifyAll` attached -
 * what `defineBlock()` and, since they're built on it, `withVerify()`/`modVerify()`/
 * `modVerifyAll()`/`branch()` all return. Lets `LoginBlock.withVerify(...)` be
 * called directly, no `!`/`?.` needed - the type says the method is there, not
 * "maybe". A plain `Block<In, Out>` (a raw object literal) doesn't get this;
 * `DefinedBlock` is still assignable anywhere a `Block` is expected.
 */
export type DefinedBlock<In extends Checkpoint<string>, Out extends Checkpoint<string>> = Omit<
  Block<In, Out>,
  "withVerify" | "modVerify" | "modVerifyAll"
> & {
  withVerify(verify: Trait[] | ((out: Out) => Trait[])): DefinedBlock<In, Out>;
  modVerify(nameOrIndex: string | number, newCheck: Trait["check"] | Trait): DefinedBlock<In, Out>;
  modVerifyAll(patches: Record<string, Trait["check"] | Trait>): DefinedBlock<In, Out>;
  /**
   * Demo narration before act - prefer `(ctx) => { ctx.ring(...); ctx.mem?.get(...) }`.
   * Chains after any existing stubBefore on this Block (library then call-site).
   * Overloads keep `ctx` typed when the author passes a lifecycle function
   * (a single union parameter would make the callback param `any`).
   */
  stubBefore(stub: import("../stub/stub.js").StubLifecycleFn<Out>): DefinedBlock<In, Out>;
  /** Demo narration after resolve. Prefer ctx callbacks over slot-map objects. */
  stub(stub: import("../stub/stub.js").StubLifecycleFn<Out>): DefinedBlock<In, Out>;
  /** Demo narration when the step fails / expected-failure path. */
  stubOnError(stub: import("../stub/stub.js").StubLifecycleFn<Out>): DefinedBlock<In, Out>;
};

/** The Checkpoint a Block resolves to. */
/** The Checkpoint a Block resolves to (its `Out`), or any Checkpoint for a Block typed loosely. */
export type BlockOut<B> = B extends Block<infer _In, infer Out> ? Out : Checkpoint<string>;
/** The list with one Block (by reference, name or position, as {@link findBlock}) replaced by `change` of it. */
export function replaceBlock<B extends SomeBlock>(list: readonly B[], ref: SomeBlock | string | number, change: (block: B) => B): B[] {
  const { index, block } = findBlock(list, ref);
  const out = [...list];
  out[index] = change(block);
  return out;
}

/** A Block in a list, by reference, name or position; throws, naming what the list has, when it isn't there. */
export function findBlock<B extends SomeBlock>(list: readonly B[], ref: SomeBlock | string | number): { index: number; block: B } {
  const index = typeof ref === "number" ? ref : list.findIndex((b) => b.name === (typeof ref === "string" ? ref : ref.name));
  const block = list[index];
  if (block) return { index, block };
  throw new WaygraphError(
    "WG_FLOW_BLOCK_NOT_FOUND",
    typeof ref === "number"
      ? MSG_FLOW_BLOCK_NOT_FOUND_BY_INDEX(ref, list.length)
      : MSG_FLOW_BLOCK_NOT_FOUND_BY_NAME(typeof ref === "string" ? ref : ref.name, list.map((b) => b.name).join(", ")),
  );
}


/**
 * Strips `withVerify`/`modVerify`/`modVerifyAll` off a Block, keeping everything
 * else - `name`, `instruction`, `next`, `requires`. Every function below that
 * returns a new Block calls this on its input first, then rebuilds through
 * `defineBlock`. Without it, a Block's attached methods close over the shape it
 * had *when they were attached* - call `.withVerify()` on a Block that
 * `branch()` added routing to afterward, and without this step the result would
 * silently drop that routing, since the stale closure never knew about it.
 */
export function stripMethods<In extends Checkpoint<string>, Out extends Checkpoint<string>>(
  block: Block<In, Out>,
): {
  name: string;
  description?: Block<In, Out>["description"];
  instruction: Block<In, Out>["instruction"];
  next?: Block<In, Out>["next"];
  requires?: Block<In, Out>["requires"];
  routes?: Block<In, Out>["routes"];
  instanceOptions?: Block<In, Out>["instanceOptions"];
} {
  return {
    name: block.name,
    instruction: block.instruction,
    ...(block.description ? { description: block.description } : {}),
    ...(block.next ? { next: block.next } : {}),
    ...(block.requires ? { requires: block.requires } : {}),
    ...(block.routes ? { routes: block.routes } : {}),
    ...(block.instanceOptions ? { instanceOptions: block.instanceOptions } : {}),
  };
}


/** What a page carries beyond a Block, as accessors (not enumerable): a decorated copy takes them by descriptor. */
const PAGE_FIELDS = ["methods", "do", "expects", "read", "nav", "checkpoint", "links", "__waygraphMethods", "__waygraphReadBlock", "__waygraphQuery", "__waygraphBare", "__waygraphCoverLayout", "__waygraphFrame", "__waygraphCovers", "__waygraphRoute"] as const;

/** Copy non-enumerable waygraph markers so decorate/withVerify keep map() kind checks. */
export function copyWaygraphRuntime(from: object, to: object): void {
  for (const key of [
    "__waygraphKind",
    "__waygraphSalt",
    "__waygraphNavUrl",
    "__waygraphNavUrlFn",
    "__waygraphScreenshot",
    "__waygraphNavClick",
    "__waygraphNavFrom",
    "__waygraphPageDeepLink",
    "__waygraphFrom",
    "__waygraphTo",
    "__waygraphResetBefore",
    "__waygraphCleanup",
    "__waygraphGiven", "__waygraphGivenGroup", "__waygraphRefused", "__waygraphRefusedBy", "__waygraphProvides", "__waygraphUndo", "__waygraphUndoOf",
    "__waygraphMethods",
    "__waygraphExpect",
    "__waygraphFor",
    "__waygraphNeeds",
    "__waygraphSets",
    "__waygraphLayout",
    "__waygraphPane", "__waygraphGroup", "__waygraphTogether",
    "__waygraphCloses",
    ...PAGE_FIELDS,
  ] as const) {
    const desc = Object.getOwnPropertyDescriptor(from, key);
    // A getter stays one (a layout link's pages are known once layouts load).
    if (desc?.get) Object.defineProperty(to, key, desc);
    else if (desc) mark(to, key, desc.value);
  }
  const ff = (from as { fastForward?: boolean }).fastForward;
  if (ff === true) {
    (to as { fastForward?: boolean }).fastForward = true;
  }
  const pace = (from as { demoPace?: unknown }).demoPace;
  if (pace !== undefined) {
    (to as { demoPace?: unknown }).demoPace = pace;
  }
}


/**
 * Builds a Block with `withVerify`/`modVerify`/`modVerifyAll` attached as
 * methods - `LoginBlock.withVerify([...])`, discoverable by typing
 * `LoginBlock.` in an editor, not just callable as `withVerify(LoginBlock, ...)`
 * if you already know it exists. A raw object literal is still a perfectly
 * valid Block (every test fixture in this codebase is one) - it just won't have
 * these attached. The methods are thin: they delegate to the identically-named
 * free functions, which remain the one place this logic actually lives.
 */
/**
 * A screenshot of the page once a Block's step is done (act, resolve, verify, its expectations, the page's read): `true`
 * for what's in view, `{ fullPage: true }` for the whole page. Kept with the run (`.waygraph/runs/<runId>/`), and as the
 * page's newest look (`.waygraph/screenshots/<Checkpoint>.png`), which Waygraph Studio shows on its map. In a demo the page
 * is taken as it is, overlay and all (hiding it would make it blink), and doesn't replace the page's look on the map.
 */
export type StepScreenshot = true | { fullPage?: boolean };

export function defineBlock<In extends Checkpoint<string>, Out extends Checkpoint<string>>(base: {
  name: string;
  description?: Block<In, Out>["description"];
  /** A screenshot once the step is done: see {@link StepScreenshot}. */
  screenshot?: StepScreenshot;
  // Narrower than Instruction's own act() - page is typed as
  // ActionPage here (the @deprecated-tagged navigation methods), not the
  // real Page. A real Page is still what's passed at runtime (Page is
  // assignable to ActionPage - same members, only the JSDoc tag differs -
  // so this satisfies Instruction.act's own wider signature structurally);
  // this only affects what an AUTHOR sees while writing act() by hand.
  instruction: Omit<Instruction<In, Out, unknown>, "act"> & {
    act(page: ActionPage, input: In, mem: MemPage): Promise<void>;
  };
  next?: Block<In, Out>["next"];
  requires?: Block<In, Out>["requires"];
  routes?: Block<In, Out>["routes"];
  instanceOptions?: Block<In, Out>["instanceOptions"];
}): DefinedBlock<In, Out> {
  const plain: Block<In, Out> = {
    name: base.name,
    instruction: base.instruction,
    ...(base.description ? { description: base.description } : {}),
    ...(base.next ? { next: base.next } : {}),
    ...(base.requires ? { requires: base.requires } : {}),
    ...(base.routes ? { routes: base.routes } : {}),
    ...(base.instanceOptions ? { instanceOptions: base.instanceOptions } : {}),
  };
  // Methods must close over `defined` (this object), not `plain` - factories
  // attach __waygraphKind/__waygraphSalt on the returned object after
  // defineBlock returns; decorate/withVerify need those markers.
  const defined: DefinedBlock<In, Out> = {
    ...plain,
    withVerify: (verify) => withVerify(defined, verify),
    modVerify: (nameOrIndex, newCheck) => modVerify(defined, nameOrIndex, newCheck),
    modVerifyAll: (patches) => modVerifyAll(defined, patches),
    stubBefore: (stub) => withStubPhase(defined, "stubBefore", stub),
    stub: (stub) => withStubPhase(defined, "stubAfter", stub),
    stubOnError: (stub) => withStubPhase(defined, "stubOnError", stub),
  };
  if (base.screenshot) mark(defined, "__waygraphScreenshot", base.screenshot === true ? {} : base.screenshot);
  return defined;
}


/**
 * Returns a new Block that runs exactly like `block` - same act/observe/resolve,
 * same routing - but with `verify` replaced. For giving one flow stricter (or
 * looser, or just different) confirmation on a Block it didn't author, without
 * that Block needing to have been written as a parameterized factory in
 * anticipation. Same move as `branch()`: decorate an existing Block, don't ask
 * every Block to pre-build its own override mechanism.
 *
 * Wrap the one Block you want to change, in place, where a flow uses it:
 * `map().gotoPage(NavLoginBlock).method(withVerify(AddToCartBlock, [...]))`.
 */
export function withVerify<B extends SomeBlock>(
  block: B,
  verify: Trait[] | ((out: BlockOut<B>) => Trait[]),
): B {
  // The engine calls `verify` with the Checkpoint this Block resolved to, which is a BlockOut<B>.
  const erased = verify as NonNullable<SomeInstruction["verify"]>;
  return rebuild(block, { ...block.instruction, verify: erased });
}


/**
 * `block` with another instruction. Everything else it carries stays (a composed Block's steps, a fast-forward flag,
 * its runtime markers), and its methods are bound to the new Block, so a chain of them keeps every change.
 */
export function rebuild<B extends SomeBlock>(block: B, instruction: SomeInstruction): B {
  const next = { ...block, ...stripMethods(block), instruction };
  Object.assign(next, {
    withVerify: (verify: Trait[] | ((out: Checkpoint<string>) => Trait[])) => withVerify(next, verify),
    modVerify: (nameOrIndex: string | number, newCheck: Trait["check"] | Trait) => modVerify(next, nameOrIndex, newCheck),
    modVerifyAll: (patches: Record<string, Trait["check"] | Trait>) => modVerifyAll(next, patches),
    stubBefore: (stub: StubLifecycleFn<Checkpoint<string>>) => withStubPhase(next, "stubBefore", stub),
    stub: (stub: StubLifecycleFn<Checkpoint<string>>) => withStubPhase(next, "stubAfter", stub),
    stubOnError: (stub: StubLifecycleFn<Checkpoint<string>>) => withStubPhase(next, "stubOnError", stub),
  });
  copyWaygraphRuntime(block, next);
  return next;
}


type StubPhaseFn<Out extends Checkpoint<string>> = StubLifecycleFn<Out>;


/** Runs a prior stub into the same ctx, so stubs chained on one Block add up. */
async function applyStubIntoCtx<Out extends Checkpoint<string>>(
  raw: StubPhaseFn<Out> | undefined,
  ctx: import("../stub/stub.js").StubCtx<Out>,
): Promise<void> {
  if (raw !== undefined) await raw(ctx);
}


function withStubPhase<In extends Checkpoint<string>, Out extends Checkpoint<string>>(
  block: Block<In, Out>,
  phase: "stubBefore" | "stubAfter" | "stubOnError",
  stub: StubPhaseFn<Out>,
): DefinedBlock<In, Out> {
  const prev = block.instruction[phase];
  const chained: StubLifecycleFn<Out> = async (ctx) => {
    await applyStubIntoCtx(prev, ctx);
    await applyStubIntoCtx(stub, ctx);
  };
  // rebuild() attaches the methods, so the result is a DefinedBlock.
  return rebuild(block, { ...block.instruction, [phase]: chained }) as DefinedBlock<In, Out>;
}


/**
 * Replaces one Trait inside `block`'s verify list, leaving every other check
 * untouched - the v1/v2/legacy-variant case, where one check needs a different
 * selector or URL pattern but the rest of the Block is identical. Addressed by
 * the Trait's own `name` (recommended - inserting or reordering other checks
 * can't silently retarget it) or, if you genuinely know the position and don't
 * need that safety, a numeric index. Either way a bad address fails loud
 * immediately instead of quietly doing nothing. `newCheck` can be a bare
 * `check` function (keeps the existing name) or a full `Trait` (to rename too).
 * Only works on a flat `verify` array - a function-form `verify` (from
 * `verify: (out) => Trait[]`) has no fixed list to address into, so this
 * throws rather than guess; use `withVerify` to replace it wholesale instead.
 */
export function modVerify<In extends Checkpoint<string>, Out extends Checkpoint<string>>(
  block: Block<In, Out>,
  nameOrIndex: string | number,
  newCheck: Trait["check"] | Trait,
): DefinedBlock<In, Out> {
  const verify = block.instruction.verify;
  if (typeof verify === "function") {
    throw new WaygraphError("WG_MODVERIFY_FUNCTION_FORM", MSG_MODVERIFY_FUNCTION_FORM(block.name));
  }
  const traits = verify ?? [];
  const index = typeof nameOrIndex === "number" ? nameOrIndex : traits.findIndex((t) => t.name === nameOrIndex);
  const existing = traits[index];
  if (!existing) {
    throw new WaygraphError(
      "WG_MODVERIFY_NOT_FOUND",
      typeof nameOrIndex === "number"
        ? MSG_MODVERIFY_NOT_FOUND_BY_INDEX(block.name, nameOrIndex, traits.length)
        : MSG_MODVERIFY_NOT_FOUND_BY_NAME(block.name, nameOrIndex, traits.map((t) => t.name).join(", ")),
    );
  }
  const replacement: Trait =
    typeof newCheck === "function"
      ? { name: typeof nameOrIndex === "string" ? nameOrIndex : existing.name, check: newCheck }
      : newCheck;
  const updated = [...traits];
  updated[index] = replacement;
  return withVerify(block, updated) as DefinedBlock<In, Out>;
}


/**
 * `modVerify`, but for several named checks in one call - a v2 variant that
 * differs in five ways from v1 shouldn't need five nested `modVerify(modVerify(
 * modVerify(...)))` calls to track by eye. `patches` keys are plain strings (a
 * Trait's `name`, not a `MemKey` instance), so an ordinary object literal is
 * fine here - unlike `MemPage`, there's no identity-collision reason to need
 * `[name, check]` pairs. Applies each patch in turn via `modVerify`, so the
 * same fail-loud-on-unknown-name behavior holds for every entry.
 */
export function modVerifyAll<In extends Checkpoint<string>, Out extends Checkpoint<string>>(
  block: Block<In, Out>,
  patches: Record<string, Trait["check"] | Trait>,
): DefinedBlock<In, Out> {
  // rebuild() keeps what the Block carries (a composed Block's steps) and attaches the methods.
  const seed = rebuild(block, block.instruction) as DefinedBlock<In, Out>;
  return Object.entries(patches).reduce(
    (current, [name, newCheck]) => modVerify(current, name, newCheck),
    seed,
  );
}
