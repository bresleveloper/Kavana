<!-- kavana:unit page:Home -->
<script setup lang="ts">
import { useTemplateRef } from 'vue'
import Hero from '@/library/Hero.vue'
import Banana from '@/webparts/Banana.vue'
import Arrows from '@/webparts/Arrows.vue'

// kavana:clause composition
const banana = useTemplateRef<InstanceType<typeof Banana>>('banana')
// kavana:end
</script>

<template>
  <!-- kavana:clause composition -->
  <div class="flex flex-col gap-10">
    <Hero title="The Dancing Banana" subtitle="Press the arrows. Watch it move." />
    <Banana ref="banana" />
    <Arrows :controls="banana" />
  </div>
  <!-- kavana:end -->
</template>
