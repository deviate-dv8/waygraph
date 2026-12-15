<script setup lang="ts">
import { computed, ref } from 'vue'
import { VueFlow, type Edge, type Node, type VueFlowStore } from '@vue-flow/core'
import { Background } from '@vue-flow/background'
import StepNode from '~/components/graph/step_node.vue'
import LaneNode from '~/components/graph/lane_node.vue'
import FrameNode from '~/components/graph/frame_node.vue'
import SketchEdge from '~/components/graph/sketch_edge.vue'

export interface PipelineStep {
  name: string
  kind: string
  description: string
  url?: string
  expects: string[]
  status?: 'passed' | 'failed' | 'running' | 'skipped'
  ms?: number | null
  /** The pane it plays in (a flow with panes, a compared run). */
  pane?: string | null
  /** Where the two sides of a compared run differed after it. */
  diffs?: string[]
  /** The step (by index) this one is part of: a fast-forward or a group, drawn as a frame around its steps. */
  parent?: number | null
  /** A flow's step that holds other steps by name (its own steps aren't played yet): drawn the same. */
  inner?: { kind: 'fast-forward' | 'group'; steps: string[] } | null
  /** A step a flow's group holds, shown by name only: not numbered, not selectable. */
  virtual?: boolean
}

/**
 * A flow's steps left to right, on the canvas: n8n's pipeline, drawn by hand. Clicking a step selects it. A flow with
 * panes is a lane per pane: each step in its pane's lane, in the order the flow plays them.
 */
const props = defineProps<{ steps: PipelineStep[]; selected: number | null }>()
const emit = defineEmits<{ select: [index: number | null] }>()

let flow: VueFlowStore | null = null
/** Fit every step in view once they're measured: on load, and as a run still playing grows a step at a time. */
function fit() {
  void flow?.fitView({ padding: 0.2, duration: 200 })
}
function ready(instance: VueFlowStore) {
  flow = instance
  fit()
}

const GAP_X = 300
const ROW = 4
/** How far down the next row of steps starts: a step's height with its expectations, and room for the arc between rows. */
const rowHeight = computed(
  () => 230 + Math.max(0, ...props.steps.map((s) => s.expects.length + (s.diffs?.length ?? 0))) * 22
)
/** The panes, in the order they first act: a lane each. None for a flow on one page. */
const lanes = computed(() => [...new Set(props.steps.flatMap((s) => (s.pane ? [s.pane] : [])))])
/** What a step that holds others is: a fast-forward (the engine's `ff-N`), or a group written by name. */
const groupKindOf = (s: PipelineStep): 'fast-forward' | 'group' =>
  s.inner?.kind ?? (/^ff-\d+$/.test(s.name) ? 'fast-forward' : 'group')
const childrenOf = computed(() => {
  const map = new Map<number, number[]>()
  props.steps.forEach((s, i) => {
    if (s.parent !== null && s.parent !== undefined && props.steps[s.parent])
      map.set(s.parent, [...(map.get(s.parent) ?? []), i])
  })
  return map
})
/** Every step beneath one, nested groups flattened, the groups themselves left out. */
const leavesOf = (i: number): number[] =>
  (childrenOf.value.get(i) ?? []).flatMap((c) => (childrenOf.value.has(c) ? leavesOf(c) : [c]))
/** The groups the viewer flipped from how they start: a fast-forward open, a group folded. */
const flipped = ref(new Set<number>())
const foldedAt = (i: number) => (groupKindOf(props.steps[i]!) === 'group') !== flipped.value.has(i)

const FRAME_TOP = 44
const FRAME_PAD = 30
const NODE_W = 260
/** What the canvas draws: the steps in order (each at a column), and a frame around the columns of an unfolded group. */
const layout = computed(() => {
  const placed: {
    id: string
    step: PipelineStep
    index: number | null
    col: number
    group?: number
    folded?: boolean
  }[] = []
  const frames: { group: number; first: number; last: number }[] = []
  let col = 0
  props.steps.forEach((s, i) => {
    if (s.parent !== null && s.parent !== undefined && props.steps[s.parent]) return
    const real = leavesOf(i)
    const names = real.length ? [] : (s.inner?.steps ?? [])
    const size = real.length || names.length
    if (!size) {
      placed.push({ id: String(i), step: s, index: i, col: col++ })
      return
    }
    if (foldedAt(i)) {
      placed.push({ id: String(i), step: s, index: i, col: col++, group: i, folded: true })
      return
    }
    // A frame stays in one row when it can, else starts on a row of its own.
    if (col % ROW !== 0 && (col % ROW) + size > ROW) col += ROW - (col % ROW)
    const first = col
    real.forEach((c) => placed.push({ id: String(c), step: props.steps[c]!, index: c, col: col++ }))
    names.forEach((name, j) =>
      placed.push({
        id: `${i}.${j}`,
        step: { name, kind: 'step', description: '', expects: [], status: s.status, virtual: true },
        index: null,
        col: col++,
      })
    )
    frames.push({ group: i, first, last: col - 1 })
    if (size > ROW) col += ROW - (col % ROW || ROW)
  })
  return { placed, frames }
})
const posOf = (c: number) => ({
  x: (c % ROW) * GAP_X,
  y: Math.floor(c / ROW) * rowHeight.value + (c % 2 ? 30 : 0),
})
const nodes = computed<Node[]>(() => {
  if (lanes.value.length) {
    // A lane per pane; along it, each step at its place in the flow, so the arrows read in order across the lanes.
    return [
      ...lanes.value.map((pane, lane) => ({
        id: `lane:${pane}`,
        type: 'lane',
        position: { x: -GAP_X + 40, y: lane * rowHeight.value + 40 },
        data: { label: pane },
        selectable: false,
      })),
      ...props.steps.map((s, index) => ({
        id: String(index),
        type: 'step',
        position: {
          x: index * (GAP_X - 40),
          y: Math.max(0, lanes.value.indexOf(s.pane ?? '')) * rowHeight.value,
        },
        data: { ...s, index, selected: props.selected === index },
      })),
    ]
  }
  const steps: Node[] = layout.value.placed.map((p) => ({
    id: p.id,
    type: 'step',
    position: posOf(p.col),
    data: {
      ...p.step,
      index: p.index ?? 0,
      selected: p.index !== null && props.selected === p.index,
      ...(p.folded
        ? { folded: leavesOf(p.group!).length || (p.step.inner?.steps.length ?? 0) }
        : {}),
    },
    ...(p.index === null ? { selectable: false } : {}),
  }))
  const frames: Node[] = layout.value.frames.map((f) => {
    const from = posOf(f.first)
    const rows = Math.floor(f.last / ROW) - Math.floor(f.first / ROW)
    const cols = rows ? ROW : f.last - f.first + 1
    return {
      id: `frame:${f.group}`,
      type: 'frame',
      position: {
        x: (rows ? 0 : from.x) - FRAME_PAD,
        y: from.y - FRAME_TOP - (f.first % 2 ? 30 : 0),
      },
      data: {
        label:
          groupKindOf(props.steps[f.group]!) === 'fast-forward'
            ? 'fast-forward'
            : props.steps[f.group]!.name,
        kind: groupKindOf(props.steps[f.group]!),
        count: f.last - f.first + 1,
        width: (cols - 1) * GAP_X + NODE_W + FRAME_PAD * 2,
        height: (rows + 1) * rowHeight.value - 60 + FRAME_TOP,
        status: props.steps[f.group]!.status,
      },
      zIndex: -1,
      draggable: false,
      selectable: false,
    }
  })
  return [...frames, ...steps]
})
const edges = computed<Edge[]>(() => {
  const order = lanes.value.length
    ? props.steps.map((s, i) => ({ id: String(i), step: s }))
    : layout.value.placed.map((p) => ({ id: p.id, step: p.step }))
  return order.slice(1).map((s, i) => ({
    id: `${order[i]!.id}->${s.id}`,
    source: order[i]!.id,
    target: s.id,
    type: 'sketch',
    data: {
      label: '',
      status:
        s.step.status === 'failed'
          ? 'failed'
          : order[i]!.step.status === 'passed' && s.step.status
            ? 'passed'
            : undefined,
    },
  }))
})
/** A click on a frame's header, or on a folded group, folds or unfolds it. */
function toggle(group: number) {
  const next = new Set(flipped.value)
  if (!next.delete(group)) next.add(group)
  flipped.value = next
}
</script>

<template>
  <VueFlow
    :nodes="nodes"
    :edges="edges"
    :nodes-connectable="false"
    :min-zoom="0.2"
    :max-zoom="1.25"
    class="h-full w-full"
    @pane-ready="ready"
    @nodes-initialized="fit"
    @node-click="
      ({ node }) => {
        if (node.type === 'frame') return toggle(Number(node.id.slice(6)))
        if (node.type !== 'step' || node.id.includes('.')) return
        if (node.data.folded) return toggle(Number(node.id))
        emit('select', Number(node.id) === props.selected ? null : Number(node.id))
      }
    "
    @pane-click="emit('select', null)"
  >
    <template #node-step="nodeProps">
      <StepNode v-bind="nodeProps" />
    </template>
    <template #node-frame="nodeProps">
      <FrameNode v-bind="nodeProps" />
    </template>
    <template #node-lane="nodeProps">
      <LaneNode v-bind="nodeProps" />
    </template>
    <template #edge-sketch="edgeProps">
      <SketchEdge v-bind="edgeProps" />
    </template>
    <Background variant="dots" :gap="22" :size="1.3" />
  </VueFlow>
</template>
