/** A Block kind's colour wherever the UI shows one (a badge on a line, in a panel, in the map's key). */
export const KIND_COLOR: Record<string, 'primary' | 'neutral' | 'success' | 'warning' | 'info'> = {
  nav: 'info',
  page: 'info',
  method: 'neutral',
  api: 'success',
  expect: 'primary',
  given: 'warning',
  refused: 'warning',
  move: 'neutral',
  link: 'info',
}

/** The kinds that make moves on the map, in the order its key lists them. */
export const MOVE_KINDS = ['nav', 'method', 'api'] as const

/** A kind's colour; one the UI doesn't know (an old run's `effect`, now a Method) is neutral, a Method's. */
export const kindColor = (kind: string) => KIND_COLOR[kind] ?? 'neutral'

/** A Block kind's icon, beside its colour: on a line's badges, in the map's key and its legend. */
export const KIND_ICON: Record<string, string> = {
  nav: 'i-lucide-compass',
  page: 'i-lucide-file-text',
  method: 'i-lucide-mouse-pointer-click',
  api: 'i-lucide-plug-zap',
  expect: 'i-lucide-badge-check',
  given: 'i-lucide-database',
  refused: 'i-lucide-shield-x',
}

/** A kind's icon; one the UI doesn't know shows a Method's. */
export const kindIcon = (kind: string) => KIND_ICON[kind] ?? KIND_ICON.method!

/** What each kind of Block does, in a line: the legend's words. */
export const KIND_MEANING: Record<string, string> = {
  nav: 'goes to a page: by its address, or a click in the app',
  method: 'one action on a page: a click, a field filled, a submit',
  api: "a call to the app's API, no page",
  expect: 'what a scenario expects on a page; only reads',
  given: 'a precondition: seeds what the scenario needs before step 1, and is undone after',
  refused: 'opens a page on purpose to be turned away; passes only on the checks it lists',
}

/** What a played step is, for how it is drawn: a precondition, a refusal (`.refused()` names its step `refused-…`), or its Block's kind. */
export function stepKind(step: { kind: string; block: string; given?: boolean }): string {
  if (step.given) return 'given'
  if (step.block.startsWith('refused-')) return 'refused'
  return step.kind
}

/** Why a step is outside the flow's own steps, in a word: a precondition, its undo, or a cleanup step. */
export function stepRole(step: {
  block: string
  given?: boolean
  cleanup?: boolean
}): string | null {
  if (step.given) return 'precondition'
  if (step.cleanup) return step.block.startsWith('undo-') ? 'undo' : 'cleanup'
  return null
}
