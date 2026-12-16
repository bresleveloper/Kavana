<!-- kavana:unit site -->
<script setup lang="ts">
// kavana:clause WebpartsCommon.Footer
defineProps<{
  text?: string
  links?: string[]
}>()
// kavana:end
</script>

<template>
  <!-- kavana:clause WebpartsCommon.Footer -->
  <footer class="px-6 py-4 text-sm text-ink">
    <span v-if="text">{{ text }}</span>
    <RouterLink v-for="page in links ?? []" :key="page" :to="{ name: page }" class="ml-4">{{ page }}</RouterLink>
  </footer>
  <!-- kavana:end -->
</template>
