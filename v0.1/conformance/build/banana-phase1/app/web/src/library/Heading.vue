<!-- kavana:unit site -->
<script setup lang="ts">
// kavana:clause WebpartsCommon.Heading
withDefaults(defineProps<{
  text: string
  level?: number
}>(), { level: 2 })
// kavana:end
</script>

<template>
  <!-- kavana:clause WebpartsCommon.Heading -->
  <component :is="'h' + level" class="font-bold text-3xl text-primary">{{ text }}</component>
  <!-- kavana:end -->
</template>
