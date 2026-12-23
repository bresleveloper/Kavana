<!-- kavana:unit page:About -->
<script setup lang="ts">
import Heading from '@/library/Heading.vue'
import TextBlock from '@/library/TextBlock.vue'
import Button from '@/library/Button.vue'
</script>

<template>
  <!-- kavana:clause composition -->
  <div class="mx-auto w-full max-w-4xl px-6 py-8 flex flex-col gap-8">
    <Heading text="Why a banana?" />
    <TextBlock text="Because every new language needs a silly first program." />
    <Button label="Back to the dance floor" target="Home" />
  </div>
  <!-- kavana:end -->
</template>
