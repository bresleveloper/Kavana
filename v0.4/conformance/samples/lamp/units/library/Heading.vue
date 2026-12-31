<!-- kavana:unit site -->
<script setup lang="ts">
// kavana:clause WebpartsCommon.Heading
withDefaults(defineProps<{
  text: string
  level?: number
}>(), { level: 2 })

// level gives the rank: 1 is the largest, and 6 the smallest
const sizes = ['text-5xl', 'text-4xl', 'text-3xl', 'text-2xl', 'text-xl', 'text-lg']
// kavana:end
</script>

<template>
  <!-- kavana:clause WebpartsCommon.Heading -->
  <component :is="'h' + level" class="font-bold text-primary" :class="sizes[level - 1]">{{ text }}</component>
  <!-- kavana:end -->
</template>
