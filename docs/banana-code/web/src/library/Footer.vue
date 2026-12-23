<!-- kavana:unit site -->
<script setup lang="ts">
// kavana:clause WebpartsCommon.Footer
withDefaults(defineProps<{
  text?: string
  links?: string[]
}>(), { links: () => [] })

// A page name shows with a space before every capital letter after the first.
function pageLabel(name: string): string {
  return name.replace(/(?!^)([A-Z])/g, ' $1')
}
// kavana:end
</script>

<template>
  <!-- kavana:clause WebpartsCommon.Footer -->
  <footer class="w-full px-6 py-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 bg-primary/10 text-ink/70 text-sm">
    <p v-if="text" class="break-words">{{ text }}</p>
    <ul v-if="links.length" class="flex flex-wrap gap-x-5 gap-y-2">
      <li v-for="page in links" :key="page">
        <RouterLink :to="{ name: page }" class="underline-offset-4 hover:underline hover:text-primary focus-visible:outline-2 focus-visible:outline-primary">{{ pageLabel(page) }}</RouterLink>
      </li>
    </ul>
  </footer>
  <!-- kavana:end -->
</template>
