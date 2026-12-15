<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { router } from '@inertiajs/vue3'
import WorkspaceLayout from '~/layouts/workspace.vue'
import { urlFor } from '~/client'
import { ago, duration } from '~/lib/format'
import type { TestPlan, TestSequence } from '#types/project'

/** How `waygraph test` plays in parallel: the lanes a run would have (planned), and the lanes of each run that happened. */
const props = defineProps<{
  project: { name: string; dir: string; waygraph: string }
  tests: TestSequence[]
  plan: TestPlan | null
}>()

/** `plan`, or the id of a test that ran. */
const picked = ref<string>(props.tests[0]?.id ?? 'plan')
const test = computed(() => props.tests.find((t) => t.id === picked.value) ?? null)
const items = computed(() => [
  { label: 'Plan: what the next run would do', value: 'plan' },
  ...props.tests.map((t) => ({
    label: `${ago(t.startedAt)} · ${duration(t.wall)}${t.running ? ' · running' : ''}`,
    value: t.id,
  })),
])

interface Bar {
  key: string
  label: string
  start: number
  end: number
  status: 'passed' | 'failed' | 'running' | 'planned' | 'waiting'
  title: string
  to: string | null
}
interface Row {
  name: string
  bars: Bar[]
}
const rows = computed<Row[]>(() => {
  if (test.value)
    return test.value.lanes.map((lane) => ({
      name: lane.name,
      bars: lane.runs.map((r) => ({
        key: r.id,
        label: r.flow,
        start: r.start,
        end: r.end,
        status: r.ok === null ? 'running' : r.ok ? 'passed' : 'failed',
        title: `${r.flow}: ${duration(r.end - r.start)}`,
        to: urlFor('runs.show', { id: r.id }),
      })),
    }))
  const plan = props.plan
  if (!plan) return []
  const by = new Map(plan.flows.map((f) => [f.key, f]))
  return plan.lanes.map((lane) => ({
    name: lane.name,
    bars: lane.slots.map((s) => {
      const f = by.get(s.key)
      return {
        key: s.key,
        label: f?.name ?? s.key,
        start: s.start,
        end: s.end,
        status: 'planned',
        title: [
          f?.name,
          f?.waits.length ? `waits for ${f.waits.join(', ')}` : '',
          f?.account.length ? `as ${f.account.join(', ')}` : '',
          f?.given.length ? `given ${f.given.join(', ')}` : '',
        ]
          .filter(Boolean)
          .join(' · '),
        to: null,
      }
    }),
  }))
})
const wall = computed(() => test.value?.wall ?? props.plan?.wall ?? 0)
const total = computed(() => test.value?.total ?? props.plan?.total ?? 0)
const left = (ms: number) => `${wall.value ? (ms / wall.value) * 100 : 0}%`
const width = (b: Bar) =>
  `${wall.value ? Math.max(0.6, ((b.end - b.start) / wall.value) * 100) : 0}%`
const colour: Record<Bar['status'], string> = {
  passed: 'bg-(--pass)/20 border-(--pass)',
  failed: 'bg-(--fail)/20 border-(--fail)',
  running: 'bg-(--run)/20 border-(--run)',
  planned: 'bg-(--color-waygraph-500)/15 border-(--color-waygraph-500)',
  waiting: 'border-dashed',
}
/** Gridlines every round number of seconds. */
const ticks = computed(() => {
  const step =
    [1, 2, 5, 10, 15, 30, 60, 120, 300, 600].find((s) => wall.value / 1000 / s <= 8) ?? 900
  return Array.from({ length: Math.floor(wall.value / 1000 / step) + 1 }, (_, i) => i * step * 1000)
})
const unplayed = computed(() =>
  test.value
    ? []
    : (props.plan?.flows ?? []).filter((f) => f.leftOut !== undefined || f.needsData.length)
)

// A test that is still playing draws itself as it goes.
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  timer = setInterval(() => {
    if (props.tests.some((t) => t.running)) router.reload({ only: ['tests'] })
  }, 2000)
})
onBeforeUnmount(() => clearInterval(timer))
</script>

<template>
  <WorkspaceLayout :project="props.project" scroll>
    <div class="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 class="font-hand text-4xl">Sequence</h1>
        <p class="text-(--ink-soft)">
          How <span class="font-mono">waygraph test</span> plays in parallel: a lane is an
          environment or a worker, a bar is a flow.
        </p>
      </div>
      <USelect v-model="picked" :items="items" class="w-72" />
    </div>

    <p v-if="!rows.length" class="island px-4 py-6 text-center text-(--ink-soft)">
      {{
        picked === 'plan'
          ? "The plan couldn't be made (waygraph test --plan)."
          : 'No run of waygraph test is in the log yet.'
      }}
    </p>
    <div v-else class="island p-4">
      <p class="mb-3 text-sm text-(--ink-soft)">
        {{ test ? 'It took' : 'About' }} {{ duration(wall) }} on {{ rows.length }}
        {{ rows.length === 1 ? 'lane' : 'lanes' }}; one lane would take {{ duration(total) }}
        <template v-if="wall">({{ (total / wall).toFixed(1) }}x).</template>
        <template v-if="!test">
          Sized by each flow's last run; a gap before a bar is a wait.</template
        >
      </p>
      <div class="relative">
        <div class="pointer-events-none absolute inset-0 ml-40">
          <div
            v-for="t in ticks"
            :key="t"
            class="absolute top-0 bottom-0 border-l border-dashed border-(--island-line)"
            :style="{ left: left(t) }"
          >
            <span class="absolute -top-4 -translate-x-1/2 text-[10px] text-(--ink-soft)"
              >{{ t / 1000 }}s</span
            >
          </div>
        </div>
        <div v-for="row in rows" :key="row.name" class="relative mt-5 flex items-center">
          <p class="w-40 shrink-0 truncate pr-2 font-mono text-xs" :title="row.name">
            {{ row.name }}
          </p>
          <div class="relative h-9 flex-1 rounded bg-(--island-line)/30">
            <component
              :is="bar.to ? 'a' : 'div'"
              v-for="bar in row.bars"
              :key="bar.key"
              :href="bar.to ?? undefined"
              :title="bar.title"
              class="absolute top-0.5 bottom-0.5 flex items-center overflow-hidden rounded border px-1.5 text-xs whitespace-nowrap"
              :class="colour[bar.status]"
              :style="{ left: left(bar.start), width: width(bar) }"
            >
              {{ bar.label }}
            </component>
          </div>
        </div>
      </div>
      <p v-if="plan?.stuck.length && !test" class="mt-4 text-sm text-(--fail)">
        These wait for each other and can't be ordered: {{ plan.stuck.join(', ') }}
      </p>
    </div>

    <div v-if="unplayed.length" class="island mt-4 p-4">
      <p class="mb-2 font-semibold">Not played by the next run</p>
      <ul class="space-y-1 text-sm">
        <li v-for="f in unplayed" :key="f.key">
          <span class="font-hand text-base">{{ f.name }}</span>
          <span class="text-(--ink-soft)">
            {{
              f.leftOut !== undefined
                ? `is left out (${f.leftOut})`
                : `needs ${f.needsData.join(', ')}: it would be skipped`
            }}</span
          >
        </li>
      </ul>
    </div>
  </WorkspaceLayout>
</template>
