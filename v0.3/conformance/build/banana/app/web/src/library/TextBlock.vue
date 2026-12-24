<!-- kavana:unit site -->
<script setup lang="ts">
import { computed } from 'vue'

// kavana:clause WebpartsCommon.TextBlock
const props = defineProps<{
  text: string
}>()

// A line break in the text starts a new paragraph
const paragraphs = computed(() => props.text.split(/\r?\n/))
// kavana:end
</script>

<template>
  <!-- kavana:clause WebpartsCommon.TextBlock -->
  <div class="w-full max-w-prose text-lg leading-relaxed text-ink">
    <p v-for="(line, index) in paragraphs" :key="index" class="whitespace-pre-wrap">{{ line }}</p>
  </div>
  <!-- kavana:end -->
</template>
