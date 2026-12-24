<!-- kavana:unit page:Room -->
<script setup lang="ts">
import { useTemplateRef } from 'vue'
import Heading from '@/library/Heading.vue'
import Lamp from '@/webparts/Lamp.vue'
import Remote from '@/webparts/Remote.vue'

// kavana:clause composition
const lamp = useTemplateRef<InstanceType<typeof Lamp>>('lamp')
// kavana:end
</script>

<template>
  <!-- kavana:clause composition -->
  <div class="mx-auto w-full max-w-4xl px-6 py-8 flex flex-col gap-8">
    <Heading text="One lamp" :level="1" />
    <Lamp ref="lamp" />
    <Remote :controls="lamp" />
  </div>
  <!-- kavana:end -->
</template>
