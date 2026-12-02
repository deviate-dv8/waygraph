<script setup lang="ts">
import { computed, ref } from 'vue'
import { urlFor } from '~/client'
import { usePlay } from '~/lib/play'

/** The checked flows being played one after another: a checklist of where each stands, with Stop, until it is closed. */
const { batch, batchActive, stop } = usePlay()
// A closed checklist stays closed for that batch; a new batch opens it again.
const closed = ref<number | null>(null)
const open = computed(() => batch.value !== null && closed.value !== batch.value.startedAt)
const done = computed(
  () =>
    batch.value?.items.filter((i) => i.status !== 'queued' && i.status !== 'playing').length ?? 0
)
const failed = computed(() => batch.value?.items.filter((i) => i.status === 'failed').length ?? 0)
const icon = (status: string) =>
  ({
    queued: 'i-lucide-circle',
    playing: 'i-lucide-loader',
    passed: 'i-lucide-circle-check',
    failed: 'i-lucide-circle-x',
    stopped: 'i-lucide-circle-slash',
  })[status] ?? 'i-lucide-circle'
const tone = (status: string) =>
  ({
    playing: 'animate-spin text-(--run)',
    passed: 'text-(--pass)',
    failed: 'text-(--fail)',
  })[status] ?? 'text-(--ink-soft)'
</script>

<template>
  <aside
    v-if="batch && open"
    class="island pointer-events-auto absolute right-3 bottom-3 z-30 flex max-h-[60vh] w-80 flex-col overflow-hidden"
  >
    <div class="flex items-center justify-between gap-2 border-b border-(--island-line) px-3 py-2">
      <div>
        <p class="text-sm font-semibold">
          {{ batch.mode === 'demo' ? 'Demo' : 'Run' }} · {{ done }} of {{ batch.items.length }}
          <span v-if="batch.video" class="text-(--ink-soft)">· recording</span>
        </p>
        <p v-if="!batchActive" class="text-xs text-(--ink-soft)">
          {{ failed ? `${failed} failed` : 'All done' }}
        </p>
      </div>
      <div class="flex items-center gap-1">
        <UButton
          v-if="batchActive"
          label="Stop"
          icon="i-lucide-square"
          size="xs"
          color="error"
          variant="soft"
          @click="stop()"
        />
        <UButton
          v-else
          icon="i-lucide-x"
          size="xs"
          color="neutral"
          variant="ghost"
          aria-label="Close"
          @click="closed = batch.startedAt"
        />
      </div>
    </div>
    <ul class="overflow-y-auto py-1">
      <li
        v-for="item in batch.items"
        :key="item.flow"
        class="flex items-center gap-2 px-3 py-1 text-sm"
      >
        <UIcon :name="icon(item.status)" class="size-4 shrink-0" :class="tone(item.status)" />
        <ULink
          v-if="item.runId"
          :to="urlFor('runs.show', { id: item.runId })"
          class="min-w-0 flex-1 truncate hover:underline"
          :title="item.flow"
          >{{ item.flow }}</ULink
        >
        <span
          v-else
          class="min-w-0 flex-1 truncate"
          :class="item.status === 'queued' ? 'text-(--ink-soft)' : ''"
          :title="item.flow"
          >{{ item.flow }}</span
        >
      </li>
    </ul>
  </aside>
</template>
