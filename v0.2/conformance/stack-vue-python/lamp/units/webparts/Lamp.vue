<!-- kavana:unit webpart:Lamp -->
<script setup lang="ts">
import { ref } from 'vue'
import { signals } from '@/kavana/signals'
import { type I_Switch, I_SwitchSignals } from '@/contracts/I_Switch'

// kavana:clause signature
const on = signals<I_Switch>(I_SwitchSignals)
defineExpose(on.api)
// kavana:end

// kavana:clause webpart:1
const level = ref(0)
const blinking = ref(false)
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

// kavana:clause on:turnOff+turnOn
on.together(['turnOff', 'turnOn'], () => {
  blinking.value = true
  setTimeout(() => { blinking.value = false }, 800)
})
// kavana:end
</script>

<template>
  <!-- kavana:clause composition -->
  <div class="flex justify-center">
    <!-- kavana:clause webpart:1 -->
    <div class="lamp rounded-full bg-primary" :class="{ blinking }" :style="{ opacity: 0.15 + level / 118 }" data-lamp></div>
    <!-- kavana:end -->
  </div>
  <!-- kavana:end -->
</template>

<style scoped>
/* kavana:clause webpart:1 */
.lamp {
  width: 160px;
  height: 160px;
  transition: opacity 0.3s;
}
/* kavana:end */

/* kavana:clause on:turnOff+turnOn */
.blinking {
  animation: blink 0.4s 2;
}
@keyframes blink {
  50% { opacity: 0.1; }
}
/* kavana:end */
</style>
