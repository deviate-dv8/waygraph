// A refused step (`.refused(Admin, Login, [Trait…])`): the flow opens a page it isn't allowed to, and the app sends it
// somewhere else. The step is typed as ending on that other page, and it passes only when the Traits the author wrote hold.
import { mark } from "../block/mark.js";
import { defineBlock } from "../block/block.js";
import { markRoute } from "../checkpoint/route.js";
import type { Checkpoint } from "../checkpoint/checkpoint.js";
import { MSG_MAP_REFUSED_NO_CHECKS, WaygraphError } from "../errors.js";
import type { SomeBlock } from "../block/some-block.js";
import type { Trait } from "../trait/trait.js";

/** The page the app is expected to send the person to: a Page Block (its checkpoint) or a Checkpoint value. */
export type RefusedLanding<L extends Checkpoint<string>> = L | { readonly checkpoint: L };

/** The Checkpoint of a landing. */
export function landingOf<L extends Checkpoint<string>>(landing: RefusedLanding<L>): L {
  return "checkpoint" in landing ? landing.checkpoint : landing;
}

/**
 * The step that opens `open` the way its own Block does, and resolves to `landing`. Its checks are only `traits`: the page's
 * own arrival checks and expectations aren't run (the page isn't what the person reaches). An error is an error: only a
 * Trait that was evaluated and held counts as the refusal.
 */
export function refusedStep(open: SomeBlock, landing: Checkpoint<string>, traits: readonly Trait[]): SomeBlock {
  if (traits.length === 0) throw new WaygraphError("WG_MAP_REFUSED_NO_CHECKS", MSG_MAP_REFUSED_NO_CHECKS(open.name));
  const ins = open.instruction;
  const built = defineBlock({
    name: `refused-${open.name}`,
    description: `Opens ${open.name} and expects to be refused: the app sends the person to ${landing.__state}.`,
    ...(open.requires ? { requires: open.requires } : {}),
    instruction: { act: ins.act, ...(ins.precondition ? { precondition: ins.precondition } : {}), resolve: () => landing, verify: [...traits] },
  }) as SomeBlock;
  mark(built, "__waygraphKind", "method");
  mark(built, "__waygraphSalt", "method");
  mark(built, "__waygraphRefused", (open as { __waygraphTo?: readonly string[] }).__waygraphTo ?? []);
  markRoute(built, ["*"], [landing.__state]);
  return built;
}
