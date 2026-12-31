<!-- kavana:unit site -->
<script setup lang="ts">
// kavana:clause WebpartsCommon.Footer
defineProps<{
  text?: string
  links?: string[]
}>()

// The name of a page, with a space before every capital letter after the first
function label(page: string) {
  return page.replace(/(?!^)([A-Z])/g, ' $1')
}
// kavana:end
</script>

<template>
  <!-- kavana:clause WebpartsCommon.Footer -->
  <footer class="flex w-full flex-wrap items-center justify-between gap-4 border-t-2 border-primary/20 bg-primary/10 px-6 py-4 text-sm text-ink/70">
    <p v-if="text">{{ text }}</p>
    <nav v-if="links && links.length" class="flex flex-wrap gap-4" aria-label="Pages">
      <RouterLink
        v-for="page in links"
        :key="page"
        :to="{ name: page }"
        class="hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-accent"
      >{{ label(page) }}</RouterLink>
    </nav>
  </footer>
  <!-- kavana:end -->
</template>
