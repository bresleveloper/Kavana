<!-- kavana:unit site -->
<script setup lang="ts">
// kavana:clause WebpartsCommon.Button
withDefaults(defineProps<{
  label: string
  target?: string
  onClick?: string
  style?: 'primary' | 'secondary' | 'ghost'
}>(), { style: 'primary' })

const base = 'inline-flex items-center justify-center rounded-site px-8 py-4 text-lg font-bold transition duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent motion-reduce:transition-none'

const variants: Record<'primary' | 'secondary' | 'ghost', string> = {
  primary: 'bg-primary text-background shadow-[0_6px_0_0_var(--color-accent)] hover:-translate-y-1 active:translate-y-1 active:shadow-[0_2px_0_0_var(--color-accent)]',
  secondary: 'border-4 border-accent text-accent hover:-translate-y-1 hover:bg-accent/20 active:translate-y-0.5',
  ghost: 'text-primary hover:-translate-y-0.5 hover:bg-primary/20 active:scale-95',
}
// kavana:end
</script>

<template>
  <!-- kavana:clause WebpartsCommon.Button -->
  <RouterLink v-if="target" :to="{ name: target }" :class="[base, variants[style]]">{{ label }}</RouterLink>
  <button v-else type="button" :class="[base, variants[style]]">{{ label }}</button>
  <!-- kavana:end -->
</template>
