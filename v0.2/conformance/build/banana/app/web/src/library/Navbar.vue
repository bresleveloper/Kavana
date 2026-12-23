<!-- kavana:unit site -->
<script setup lang="ts">
import { useRoute } from 'vue-router'
import { isPicture } from '@/kavana/images'

// kavana:clause WebpartsCommon.Navbar
withDefaults(defineProps<{
  brand: string
  links: string[]
  logo?: string
  sticky?: boolean
}>(), { sticky: true })

const route = useRoute()

// The name of a page, with a space before every capital letter after the first
function label(page: string) {
  return page.replace(/(?!^)([A-Z])/g, ' $1')
}
// kavana:end
</script>

<template>
  <!-- kavana:clause WebpartsCommon.Navbar -->
  <header class="w-full border-b-2 border-primary bg-background" :class="sticky ? 'sticky top-0 z-20' : ''">
    <div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-6 py-4">
      <div class="flex items-center gap-3">
        <img v-if="logo && isPicture(logo)" :src="logo" :alt="brand" class="h-10 w-auto rounded-site" />
        <div v-else-if="logo" role="img" :aria-label="logo" class="size-10 rounded-site bg-primary/20"></div>
        <span class="text-2xl font-bold text-primary">{{ brand }}</span>
      </div>
      <nav class="flex flex-wrap gap-2" aria-label="Pages">
        <RouterLink
          v-for="page in links"
          :key="page"
          :to="{ name: page }"
          class="rounded-site px-4 py-2 font-bold transition duration-200 [transition-timing-function:cubic-bezier(0.34,1.56,0.64,1)] hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          :class="route.name === page ? 'bg-primary text-background' : 'text-ink hover:text-primary'"
        >{{ label(page) }}</RouterLink>
      </nav>
    </div>
  </header>
  <!-- kavana:end -->
</template>
