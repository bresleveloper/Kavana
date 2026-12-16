<!-- kavana:unit webpart:Lights.Caption -->
<script setup lang="ts">
import DesignBadge from '@/webparts/Design/Badge.vue'

// kavana:clause signature
defineProps<{
  label: string
}>()
// kavana:end
</script>

<template>
  <!-- kavana:clause composition -->
  <DesignBadge :label="label" />
  <!-- kavana:end -->
</template>
