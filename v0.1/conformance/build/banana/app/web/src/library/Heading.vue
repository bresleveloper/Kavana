<!-- kavana:unit site -->
<script setup lang="ts">
import { computed } from 'vue'

// kavana:clause WebpartsCommon.Heading
const props = withDefaults(defineProps<{
  text: string
  level?: number
}>(), { level: 2 })

// level gives the rank: 1 is the largest, and 6 the smallest
const sizes = ['text-5xl', 'text-4xl', 'text-3xl', 'text-2xl', 'text-xl', 'text-lg']
const rank = computed(() => Math.min(6, Math.max(1, Math.round(props.level))))
// kavana:end
</script>

<template>
  <!-- kavana:clause WebpartsCommon.Heading -->
  <component :is="'h' + rank" class="break-words font-bold leading-tight text-primary" :class="sizes[rank - 1]">{{ text }}</component>
  <!-- kavana:end -->
</template>
