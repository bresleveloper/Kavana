<!-- kavana:unit site -->
<script setup lang="ts">
// kavana:clause WebpartsCommon.Footer
const props = withDefaults(defineProps<{
  text?: string
  links?: string[]
}>(), { links: () => [] })

// a space goes before every capital letter after the first: AboutUs reads About Us
function pageLabel(name: string) {
  return name.replace(/(?!^)([A-Z])/g, ' $1')
}
// kavana:end
</script>

<template>
  <!-- kavana:clause WebpartsCommon.Footer -->
  <footer class="w-full bg-background border-t border-primary/20">
    <div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-6 py-4 text-sm text-ink/60">
      <p v-if="text">{{ text }}</p>
      <nav v-if="links.length" class="flex flex-wrap items-center gap-x-4 gap-y-2">
        <RouterLink v-for="page in links" :key="page" :to="{ name: page }" class="rounded-site hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">{{ pageLabel(page) }}</RouterLink>
      </nav>
    </div>
  </footer>
  <!-- kavana:end -->
</template>
