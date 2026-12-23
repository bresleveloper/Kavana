<!-- kavana:unit site -->
<script setup lang="ts">
import { useRoute } from 'vue-router'
import { isPicture } from '@/kavana/images'

// kavana:clause WebpartsCommon.Navbar
const props = withDefaults(defineProps<{
  brand: string
  links: string[]
  logo?: string
  sticky?: boolean
}>(), { sticky: true })

const route = useRoute()

// a space goes before every capital letter after the first: AboutUs reads About Us
function pageLabel(name: string) {
  return name.replace(/(?!^)([A-Z])/g, ' $1')
}
// kavana:end
</script>

<template>
  <!-- kavana:clause WebpartsCommon.Navbar -->
  <header class="w-full bg-background border-b border-primary/20" :class="sticky ? 'sticky top-0 z-50' : ''">
    <div class="flex flex-wrap items-center gap-x-6 gap-y-3 px-6 py-4">
      <img v-if="logo && isPicture(logo)" :src="logo" :alt="brand" class="h-8 w-auto" />
      <div v-else-if="logo" role="img" :aria-label="logo" class="h-8 w-8 rounded-site bg-primary/20"></div>
      <span class="text-lg font-bold text-ink">{{ brand }}</span>
      <nav class="flex flex-wrap items-center gap-x-4 gap-y-2">
        <RouterLink v-for="page in links" :key="page" :to="{ name: page }" class="px-3 py-1.5 rounded-site transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" :class="route.name === page ? 'bg-primary text-background font-medium' : 'text-ink/80 hover:text-primary'" :aria-current="route.name === page ? 'page' : undefined">{{ pageLabel(page) }}</RouterLink>
      </nav>
    </div>
  </header>
  <!-- kavana:end -->
</template>
