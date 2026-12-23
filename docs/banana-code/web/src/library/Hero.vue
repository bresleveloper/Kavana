<!-- kavana:unit site -->
<script setup lang="ts">
import { isPicture } from '@/kavana/images'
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

const alignClass = { left: 'text-left', center: 'text-center', right: 'text-right' }
// kavana:end
</script>

<template>
  <!-- kavana:clause WebpartsCommon.Hero -->
  <section class="w-full min-w-0 flex flex-col gap-6" :class="alignClass[align]">
    <img v-if="image && isPicture(image)" :src="image" :alt="title" class="block w-full max-h-96 object-cover rounded-site" />
    <div v-else-if="image" role="img" :aria-label="image" class="w-full h-64 rounded-site bg-primary/20"></div>
    <h1 class="text-5xl font-bold leading-tight text-primary break-words">{{ title }}</h1>
    <p v-if="subtitle" class="text-2xl text-ink/80 break-words">{{ subtitle }}</p>
    <Button v-if="cta" :label="cta" :target="target" />
  </section>
  <!-- kavana:end -->
</template>
