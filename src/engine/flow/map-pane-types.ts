// The types a flow with panes is checked with: where each pane is, and where each ends up after a `together`.
import type { Checkpoint } from "../checkpoint/checkpoint.js";
import type { MemPage } from "../mem/mem.js";
import type { MapBuilder } from "./map-builder.js";

/** Where each pane of a flow is, by name: what `.in()` checks the steps after it against. */
export type PaneAt = { readonly [pane: string]: Checkpoint<string> };

/** Where each pane is after a `together`: the panes its branches acted in, each where its branch ended; the rest as they were. */
export type TogetherAt<P extends PaneAt, B extends readonly unknown[]> = Omit<P, keyof BranchEnds<B>> & BranchEnds<B>;
type BranchEnds<B extends readonly unknown[]> = UnionToIntersection<
  { [I in keyof B]: B[I] extends (m: never) => MapBuilder<infer O, infer _N, infer _Q, infer E> ? Record<E, O> : never }[number]
>;
type UnionToIntersection<U> = (U extends unknown ? (k: U) => void : never) extends (k: infer I) => void ? I : never;

/** `when` only on a step that stays on its Checkpoint: a skipped step ends where it started. */
export type WhenOpt<Out, NextOut> = [NextOut] extends [Out] ? { when?: (mem: MemPage) => boolean } : { when?: never };
