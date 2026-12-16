<!-- kavana:unit webpart:Remote -->
<script setup lang="ts">
import { ref } from 'vue'
import type { I_Switch } from '@/contracts/I_Switch'

// kavana:clause signature
const props = defineProps<{
  controls: I_Switch | null
}>()
// kavana:end

// kavana:clause when:controls.turnOn
function onPressed() {
  props.controls?.turnOn()
}
// kavana:end

// kavana:clause when:controls.turnOff
function offPressed() {
  props.controls?.turnOff()
}
// kavana:end

// kavana:clause when:controls.dim
const level = ref(50)
function sliderMoved() {
  props.controls?.dim(level.value)
}
// kavana:end
</script>

<template>
  <!-- kavana:clause composition -->
  <!-- kavana:clause webpart:1 -->
  <div class="flex items-center justify-center gap-4">
    <button type="button" class="px-4 py-2 rounded-site bg-primary text-background" data-on @click="onPressed">On</button>
    <button type="button" class="px-4 py-2 rounded-site bg-primary text-background" data-off @click="offPressed">Off</button>
    <input type="range" min="0" max="100" v-model.number="level" @input="sliderMoved" />
  </div>
  <!-- kavana:end -->
  <!-- kavana:end -->
</template>
