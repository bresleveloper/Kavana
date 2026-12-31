<!-- kavana:unit site -->
<script setup lang="ts">
// kavana:clause WebpartsCommon.TextBlock
defineProps<{
  text: string
}>()
// kavana:end
</script>

<template>
  <!-- kavana:clause WebpartsCommon.TextBlock -->
  <p class="mx-auto max-w-2xl px-4 text-lg leading-relaxed text-ink/80">{{ text }}</p>
  <!-- kavana:end -->
</template>
