<!-- kavana:unit webpart:Lights.Lamp -->
<script setup lang="ts">
import { ref } from 'vue'
import { signals } from '@/kavana/signals'
import { type I_Switch, I_SwitchSignals } from '@/contracts/Lights/I_Switch'

// kavana:clause signature
const on = signals<I_Switch>(I_SwitchSignals)
defineExpose(on.api)
// kavana:end

// kavana:clause webpart:1
const level = ref(0)
// kavana:end

// kavana:clause on:turnOn
on.one('turnOn', () => {
  level.value = 100
})
// kavana:end

// kavana:clause on:turnOff
on.one('turnOff', () => {
  level.value = 0
})
// kavana:end

// kavana:clause on:dim
on.one('dim', (value) => {
  level.value = Math.max(0, Math.min(100, value))
})
// kavana:end
</script>

<template>
  <!-- kavana:clause composition -->
  <div class="flex justify-center">
    <!-- kavana:clause webpart:1 -->
    <div class="lamp rounded-full bg-primary" :style="{ opacity: level / 100 }"></div>
    <!-- kavana:end -->
  </div>
  <!-- kavana:end -->
</template>

<style scoped>
/* kavana:clause webpart:1 */
.lamp {
  width: 160px;
  height: 160px;
  box-shadow: 0 0 60px 20px var(--color-primary);
  transition: opacity 0.25s ease-out;
}
/* kavana:end */
</style>
