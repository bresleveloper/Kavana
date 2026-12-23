<!-- kavana:unit site -->
<script setup lang="ts">
// kavana:clause WebpartsCommon.Navbar
withDefaults(defineProps<{
  brand: string
  links: string[]
  logo?: string
  sticky?: boolean
}>(), { sticky: true })

function label(page: string) {
  return page.replace(/([a-z0-9])([A-Z])/g, '$1 $2')
}
// kavana:end
</script>

<template>
  <!-- kavana:clause WebpartsCommon.Navbar -->
  <nav class="flex items-center gap-6 px-6 py-4 bg-background" :class="{ 'sticky top-0': sticky }">
    <img v-if="logo" :src="logo" alt="" class="h-8" />
    <span class="font-bold text-primary">{{ brand }}</span>
    <RouterLink v-for="page in links" :key="page" :to="{ name: page }" class="text-ink">{{ label(page) }}</RouterLink>
  </nav>
  <!-- kavana:end -->
</template>
