<script setup lang="ts">
import PaperLayout from '~/layouts/paper.vue'
import { Link } from '@adonisjs/inertia/vue'
</script>

<template>
  <PaperLayout>
    <h1 class="font-hand text-3xl">Not on the map</h1>
    <p class="text-(--ink-soft)">There's no page here. Head back to the map.</p>
    <Link route="map" class="text-(--color-waygraph-500) hover:underline">Back to the map</Link>
  </PaperLayout>
</template>
