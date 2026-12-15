// A step that belongs to a named part of a flow (`steps("Sign in as the planner", …)`): the run log says which, and Studio draws
// the steps of one play of the part as a single group.
import { mark } from "./mark.js";
import { copyWaygraphRuntime } from "./block.js";
import type { SomeBlock } from "./some-block.js";

/** A named part's name, and which play of it (every `.steps(part)` is its own). */
export interface GroupMark {
  name: string;
  id: number;
}

/** A copy of `block` that belongs to `group`; the Block itself, shared by other flows, is untouched. */
export function inGroup(block: SomeBlock, group: GroupMark): SomeBlock {
  const next: SomeBlock = { ...block };
  copyWaygraphRuntime(block, next);
  mark(next, "__waygraphGroup", group);
  return next;
}

/** The group a step belongs to, if it does. */
export function groupOf(block: object): GroupMark | undefined {
  return (block as { __waygraphGroup?: GroupMark }).__waygraphGroup;
}

let seq = 0;
/** The next group play's id: unique in this process. */
export const nextGroupId = (): number => ++seq;
