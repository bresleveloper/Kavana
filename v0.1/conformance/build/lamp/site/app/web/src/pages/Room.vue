<!-- kavana:unit page:Room -->
<script setup lang="ts">
import { useTemplateRef } from 'vue'
import Heading from '@/library/Heading.vue'
import LightsLamp from '@/webparts/Lights/Lamp.vue'
import LightsCaption from '@/webparts/Lights/Caption.vue'
import Remote from '@/webparts/Remote.vue'

// kavana:clause composition
const lamp = useTemplateRef<InstanceType<typeof LightsLamp>>('lamp')
// kavana:end
</script>

<template>
  <!-- kavana:clause composition -->
  <div class="mx-auto w-full max-w-4xl px-6 py-8 flex flex-col gap-8">
    <Heading text="One lamp" :level="1" />
    <LightsLamp ref="lamp" />
    <LightsCaption label="The lamp on the table" />
    <Remote :controls="lamp" />
  </div>
  <!-- kavana:end -->
</template>
