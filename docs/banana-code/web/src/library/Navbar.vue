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

// A page name shows with a space before every capital letter after the first.
function pageLabel(name: string): string {
  return name.replace(/(?!^)([A-Z])/g, ' $1')
}
// kavana:end
</script>

<template>
  <!-- kavana:clause WebpartsCommon.Navbar -->
  <header class="w-full bg-background border-b border-primary/20" :class="sticky ? 'sticky top-0 z-50' : 'relative'">
    <nav class="w-full px-6 py-4 flex flex-wrap items-center gap-x-8 gap-y-3" aria-label="Main">
      <div class="flex items-center gap-3 min-w-0">
        <img v-if="logo && isPicture(logo)" :src="logo" :alt="brand" class="h-10 w-auto rounded-site" />
        <div v-else-if="logo" role="img" :aria-label="logo" class="size-10 rounded-site bg-primary/20"></div>
        <span class="text-2xl font-bold text-primary break-words">{{ brand }}</span>
      </div>
      <ul class="flex flex-wrap gap-x-5 gap-y-2">
        <li v-for="page in links" :key="page">
          <RouterLink
            :to="{ name: page }"
            class="px-2 py-1 rounded-site font-bold transition duration-200 focus-visible:outline-2 focus-visible:outline-primary"
            :class="route.name === page ? 'text-ink border-b-4 border-accent' : 'text-ink/70 hover:text-primary'"
            :aria-current="route.name === page ? 'page' : undefined"
          >{{ pageLabel(page) }}</RouterLink>
        </li>
      </ul>
    </nav>
  </header>
  <!-- kavana:end -->
</template>
