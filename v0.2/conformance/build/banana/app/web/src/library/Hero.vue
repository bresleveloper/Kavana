<!-- kavana:unit site -->
<script setup lang="ts">
import Button from '@/library/Button.vue'
import { isPicture } from '@/kavana/images'

// kavana:clause WebpartsCommon.Hero
withDefaults(defineProps<{
  title: string
  subtitle?: string
  image?: string
  cta?: string
  target?: string
  align?: 'left' | 'center' | 'right'
}>(), { align: 'center' })

// The text and the button stand at the left, in the center or at the right
const alignClass = {
  left: 'items-start text-left',
  center: 'items-center text-center',
  right: 'items-end text-right',
}
// kavana:end
</script>

<template>
  <!-- kavana:clause WebpartsCommon.Hero -->
  <section class="flex w-full flex-col gap-6" :class="alignClass[align]">
    <img v-if="image && isPicture(image)" :src="image" :alt="title" class="max-h-[480px] w-full rounded-site object-cover" />
    <div v-else-if="image" role="img" :aria-label="image" class="h-64 w-full rounded-site bg-primary/20"></div>
    <h1 class="break-words text-6xl font-bold leading-tight text-primary md:text-7xl">{{ title }}</h1>
    <p v-if="subtitle" class="text-2xl text-ink/80">{{ subtitle }}</p>
    <Button v-if="cta" :label="cta" :target="target" />
  </section>
  <!-- kavana:end -->
</template>
