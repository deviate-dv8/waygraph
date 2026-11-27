// Who's given a Block (`for`): the accounts a page opens for, a Method's button shows for, a layout link shows for.
// Without `for`, every account. The access tests and `waygraph check` read it.
import type { Account } from "../flow/account.js";
import type { Trait } from "../trait/trait.js";
import { mark } from "./mark.js";

/** Records who `block` is given to, when it says. */
export function markFor(block: object, given: readonly Account[] | undefined, refused?: readonly Trait[]): void {
  if (given) mark(block, "__waygraphFor", given.map((a) => a.name));
  if (refused?.length) mark(block, "__waygraphRefusedBy", [...refused]);
}

/** The Traits that say how a page turns away an account it isn't given, when it says. */
export function refusalOf(block: object): readonly Trait[] | undefined {
  return (block as { __waygraphRefusedBy?: readonly Trait[] }).__waygraphRefusedBy;
}

/** The names of the accounts `block` is given to; undefined: every account. */
export function givenTo(block: object): readonly string[] | undefined {
  return (block as { __waygraphFor?: readonly string[] }).__waygraphFor;
}
