<!-- kavana:unit site -->
<script setup lang="ts">
import { computed } from 'vue'

// kavana:clause WebpartsCommon.TextBlock
const props = defineProps<{
  text: string
}>()

// a line break in the text starts a new paragraph
const paragraphs = computed(() => props.text.split('\n').filter((line) => line.trim() !== ''))
// kavana:end
</script>

<template>
  <!-- kavana:clause WebpartsCommon.TextBlock -->
  <div class="w-full flex flex-col gap-4">
    <p v-for="(paragraph, index) in paragraphs" :key="index" class="max-w-prose text-base leading-relaxed text-ink">{{ paragraph }}</p>
  </div>
  <!-- kavana:end -->
</template>
