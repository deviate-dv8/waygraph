<script setup lang="ts">
import { computed } from 'vue'
import type { ProjectOverview } from '#types/project'

/** The project at a glance, as `waygraph info` prints it: where it points, what is in it, its labels, regression sets and accounts. */
const props = defineProps<{ overview: ProjectOverview }>()

/** How deep a label sits: `checkout/guest` is under `checkout`. */
const depthOf = (name: string) => name.split('/').length - 1
/** Labels in path order, so a label is followed by the ones beneath it. */
const labels = computed(() =>
  [...props.overview.labels].sort((a, b) => a.name.localeCompare(b.name))
)
</script>

<template>
  <section class="mb-8 space-y-6">
    <div>
      <h2 class="mb-1 flex items-center gap-1.5 text-lg font-semibold">
        <UIcon name="i-lucide-gauge" class="size-5 text-(--ink-soft)" /> Overview
      </h2>
      <p class="text-sm text-(--ink-soft)">
        <template v-if="props.overview.baseUrl">
          Base URL <span class="font-mono">{{ props.overview.baseUrl }}</span>
          <template v-if="props.overview.baseUrlFrom">
            (from {{ props.overview.baseUrlFrom }})</template
          >.
        </template>
        <template v-if="props.overview.env">
          Environment <span class="font-mono">{{ props.overview.env.mode }}</span
          ><template v-if="props.overview.env.files.length">
            , read from
            <span class="font-mono">{{ props.overview.env.files.join(', ') }}</span></template
          ><template v-else>, no .env files</template>.
        </template>
      </p>
      <p v-if="props.overview.baseUrls.length > 1" class="mt-1 text-sm text-(--ink-soft)">
        {{ props.overview.baseUrls.length }} environments, in order (<span class="font-mono"
          >waygraph test</span
        >
        and <span class="font-mono">run --label</span> spread the flows over them; the first is the
        default):
        <span class="font-mono">{{ props.overview.baseUrls.join(', ') }}</span>
      </p>
      <div class="mt-2 flex flex-wrap gap-2">
        <UBadge
          v-for="c in props.overview.counts"
          :key="c.label"
          :label="`${c.value} ${c.label}`"
          color="neutral"
          variant="outline"
          size="sm"
        />
      </div>
    </div>

    <div v-if="props.overview.labels.length">
      <h3 class="mb-1 flex items-center gap-1.5 font-semibold">
        <UIcon name="i-lucide-tags" class="size-4 text-(--ink-soft)" /> Labels
      </h3>
      <ul class="island divide-y divide-(--island-line)">
        <li
          v-for="l in labels"
          :key="l.name"
          class="flex flex-wrap items-center gap-2 px-3 py-2 text-sm"
        >
          <UBadge
            :label="l.name"
            icon="i-lucide-tag"
            color="primary"
            variant="subtle"
            size="sm"
            :style="{ marginLeft: `${depthOf(l.name) * 1.25}rem` }"
          />
          <span class="text-xs text-(--ink-soft)"
            >{{ l.count }} {{ l.count === 1 ? 'flow' : 'flows' }}</span
          >
          <span v-if="l.description" class="text-sm">{{ l.description }}</span>
          <span v-if="l.after?.length" class="text-xs text-(--ink-soft)"
            >starts after {{ l.after.join(', ') }}</span
          >
          <span v-if="l.flows?.length" class="font-mono text-xs text-(--ink-soft)"
            >picks {{ l.flows.join(', ') }}</span
          >
          <UBadge
            v-if="!l.declared"
            label="not in the config"
            color="warning"
            variant="subtle"
            size="sm"
          />
          <UBadge
            v-else-if="l.count === 0"
            label="no flow carries it"
            color="warning"
            variant="subtle"
            size="sm"
          />
        </li>
      </ul>
    </div>

    <div v-if="props.overview.regression.length">
      <h3 class="mb-1 flex items-center gap-1.5 font-semibold">
        <UIcon name="i-lucide-circle-slash" class="size-4 text-(--ink-soft)" /> Regression
      </h3>
      <p class="mb-2 text-xs text-(--ink-soft)">
        What the full run (<span class="font-mono">waygraph test</span>) plays: every flow except
        what a set leaves out. <span class="font-mono">--regression &lt;set&gt;</span> picks
        another; <span class="font-mono">--label</span> and
        <span class="font-mono">--all</span> play them anyway.
      </p>
      <ul class="island divide-y divide-(--island-line)">
        <li
          v-for="r in props.overview.regression"
          :key="r.name"
          class="space-y-1 px-3 py-2 text-sm"
        >
          <div class="flex flex-wrap items-center gap-2">
            <span class="font-mono font-semibold">{{ r.name }}</span>
            <UBadge
              v-if="r.include.length"
              :label="`include ${r.include.join(', ')}`"
              color="info"
              variant="subtle"
              size="sm"
            />
            <UBadge
              v-if="r.exclude.length"
              :label="`exclude ${r.exclude.join(', ')}`"
              color="warning"
              variant="subtle"
              size="sm"
            />
          </div>
          <p v-if="r.leftOut.length" class="text-xs text-(--ink-soft)">
            Leaves out:
            <span v-for="(f, i) in r.leftOut" :key="f.flow" class="font-mono"
              >{{ f.flow }} ({{ f.why }})<template v-if="i < r.leftOut.length - 1"
                >,
              </template></span
            >
          </p>
          <p v-else class="text-xs text-(--ink-soft)">Leaves out no flow.</p>
        </li>
      </ul>
    </div>

    <div v-if="props.overview.accounts.length">
      <h3 class="mb-1 flex items-center gap-1.5 font-semibold">
        <UIcon name="i-lucide-users" class="size-4 text-(--ink-soft)" /> Accounts
      </h3>
      <ul class="island divide-y divide-(--island-line)">
        <li
          v-for="a in props.overview.accounts"
          :key="a.name"
          class="flex flex-wrap items-center gap-2 px-3 py-2 text-sm"
        >
          <span class="font-mono font-semibold">{{ a.name }}</span>
          <UBadge
            v-if="a.ttl"
            :label="`session ${a.ttl}`"
            icon="i-lucide-timer"
            color="neutral"
            variant="outline"
            size="sm"
            title="How long a signed-in session is kept (ttl)"
          />
          <UBadge
            v-else
            label="session kept for the process"
            color="neutral"
            variant="outline"
            size="sm"
          />
          <UBadge
            v-for="t in a.stillIn"
            :key="t"
            :label="`still in: ${t}`"
            icon="i-lucide-badge-check"
            color="success"
            variant="subtle"
            size="sm"
            title="Checked after a kept session is restored; when it fails the account signs in again"
          />
        </li>
      </ul>
    </div>
  </section>
</template>
