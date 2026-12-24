<!-- kavana:unit site -->
<script setup lang="ts">
import Button from '@/library/Button.vue'

// kavana:clause WebpartsCommon.Hero
withDefaults(defineProps<{
  title: string
  subtitle?: string
  image?: string
  cta?: string
  target?: string
  align?: 'left' | 'center' | 'right'
}>(), { align: 'center' })

const alignClass = {
  left: 'items-start text-left',
  center: 'items-center text-center',
  right: 'items-end text-right',
}
// kavana:end
</script>

<template>
  <!-- kavana:clause WebpartsCommon.Hero -->
  <section class="px-4 py-12 md:py-20">
    <div class="mx-auto flex max-w-4xl flex-col gap-6 rounded-site border-4 border-primary bg-primary/10 p-8 md:p-14" :class="alignClass[align]">
      <img v-if="image" :src="image" :alt="title" class="max-h-72 w-full rounded-site object-cover" />
      <h1 class="text-4xl font-bold leading-tight text-primary md:text-6xl">{{ title }}</h1>
      <p v-if="subtitle" class="max-w-2xl text-lg text-ink/80">{{ subtitle }}</p>
      <Button v-if="cta" :label="cta" :target="target" />
    </div>
  </section>
  <!-- kavana:end -->
</template>
