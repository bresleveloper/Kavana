<!-- kavana:unit webpart:Design.Badge -->
<script setup lang="ts">
// kavana:clause signature
defineProps<{
  label: string
}>()
// kavana:end
</script>

<template>
  <!-- kavana:clause composition -->
  <div class="inline-flex">
    <!-- kavana:clause webpart:1 -->
    <span class="whitespace-nowrap rounded-full bg-primary/20 px-3 py-1 text-sm font-medium text-primary">{{ label }}</span>
    <!-- kavana:end -->
  </div>
  <!-- kavana:end -->
</template>
