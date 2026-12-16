<script setup lang="ts">
/** The frame around steps that belong together (a fast-forward, a group): its kind and size, and a header that folds it. */
const props = defineProps<{
  data: {
    label: string
    kind: 'fast-forward' | 'together' | 'group'
    count: number
    width: number
    height: number
    status?: 'passed' | 'failed' | 'running' | 'skipped'
  }
}>()
</script>

<template>
  <div
    class="rounded-xl border-2 border-dashed"
    :class="
      props.data.status === 'failed'
        ? 'border-(--fail)'
        : props.data.status === 'passed'
          ? 'border-(--pass)'
          : 'border-(--color-waygraph-400)'
    "
    :style="{
      width: `${props.data.width}px`,
      height: `${props.data.height}px`,
      background: 'color-mix(in srgb, var(--color-waygraph-500) 5%, transparent)',
    }"
  >
    <div
      class="flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-sm text-(--color-waygraph-600) dark:text-(--color-waygraph-300)"
      title="Fold or unfold"
    >
      <UIcon
        :name="
          props.data.kind === 'fast-forward'
            ? 'i-lucide-fast-forward'
            : props.data.kind === 'together'
              ? 'i-lucide-split'
              : 'i-lucide-layers'
        "
        class="size-4 shrink-0"
      />
      <span class="font-hand text-base">{{ props.data.label }}</span>
      <span class="text-xs text-(--ink-soft)"
        >{{ props.data.count }} {{ props.data.count === 1 ? 'step' : 'steps' }}</span
      >
      <UIcon name="i-lucide-chevron-down" class="ml-auto size-4 shrink-0" />
    </div>
  </div>
</template>
