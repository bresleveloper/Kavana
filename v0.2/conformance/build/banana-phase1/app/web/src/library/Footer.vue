<!-- kavana:unit site -->
<script setup lang="ts">
// kavana:clause WebpartsCommon.Footer
defineProps<{
  text?: string
  links?: string[]
}>()

// A page's name as a label: AboutUs reads About Us.
function label(page: string) {
  return page.replace(/(?!^)([A-Z])/g, ' $1')
}
// kavana:end
</script>

<template>
  <!-- kavana:clause WebpartsCommon.Footer -->
  <footer class="mt-auto flex flex-col items-center gap-3 border-t-4 border-accent bg-primary/10 px-6 py-8 text-center">
    <nav v-if="links?.length" class="flex flex-wrap justify-center gap-3">
      <RouterLink
        v-for="page in links"
        :key="page"
        :to="{ name: page }"
        class="rounded-full px-4 py-2 font-bold text-primary transition duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:-translate-y-0.5 hover:scale-105 hover:bg-primary/20 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none"
      >{{ label(page) }}</RouterLink>
    </nav>
    <p v-if="text" class="text-sm text-ink/70">{{ text }}</p>
  </footer>
  <!-- kavana:end -->
</template>
