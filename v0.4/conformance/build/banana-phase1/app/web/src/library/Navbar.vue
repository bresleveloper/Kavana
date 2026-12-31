<!-- kavana:unit site -->
<script setup lang="ts">
// kavana:clause WebpartsCommon.Navbar
withDefaults(defineProps<{
  brand: string
  links: string[]
  logo?: string
  sticky?: boolean
}>(), { sticky: true })

// A page's name as a label: AboutUs reads About Us.
function label(page: string) {
  return page.replace(/(?!^)([A-Z])/g, ' $1')
}
// kavana:end
</script>

<template>
  <!-- kavana:clause WebpartsCommon.Navbar -->
  <header class="z-50 bg-background px-3 pt-3" :class="sticky ? 'sticky top-0' : 'relative'">
    <nav class="mx-auto flex max-w-5xl items-center justify-between gap-4 rounded-site bg-primary px-5 py-3 text-background shadow-[0_6px_0_0_var(--color-accent)]">
      <div class="flex items-center gap-3">
        <img v-if="logo" :src="logo" :alt="brand" class="h-10 w-10 rounded-full object-cover" />
        <span class="text-2xl font-bold">{{ brand }}</span>
      </div>
      <ul class="flex flex-wrap items-center gap-2">
        <li v-for="page in links" :key="page">
          <RouterLink
            :to="{ name: page }"
            active-class="bg-background text-primary"
            class="inline-block rounded-full px-4 py-2 font-bold transition duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:-translate-y-0.5 hover:scale-105 hover:bg-background/20 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none"
          >{{ label(page) }}</RouterLink>
        </li>
      </ul>
    </nav>
  </header>
  <!-- kavana:end -->
</template>
