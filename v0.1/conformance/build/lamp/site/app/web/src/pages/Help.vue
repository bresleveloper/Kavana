<!-- kavana:unit page:Help -->
<script setup lang="ts">
import TextBlock from '@/library/TextBlock.vue'
import Button from '@/library/Button.vue'
import DesignBadge from '@/webparts/Design/Badge.vue'
</script>

<template>
  <!-- kavana:clause composition -->
  <div class="mx-auto w-full max-w-4xl px-6 py-8 flex flex-col gap-8">
    <DesignBadge label="Help" />
    <TextBlock text="Press On or Off, or move the slider." />
    <Button label="Back" target="Room" />
  </div>
  <!-- kavana:end -->
</template>
