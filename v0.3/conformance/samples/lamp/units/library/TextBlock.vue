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
  <p class="text-ink">{{ text }}</p>
  <!-- kavana:end -->
</template>
