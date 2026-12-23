<!-- kavana:unit webpart:Arrows -->
<script setup lang="ts">
import { onMounted, onUnmounted, reactive } from 'vue'
import type { I_ArrowControl } from '@/contracts/I_ArrowControl'

// kavana:clause signature
const props = defineProps<{
  controls: I_ArrowControl | null
}>()
// kavana:end

// kavana:clause webpart:1
const pressed = reactive({ up: false, down: false, left: false, right: false })
// kavana:end

// kavana:clause when:controls.pressUp
let upStartedAt = 0
function upDown() {
  if (pressed.up) return
  pressed.up = true
  upStartedAt = performance.now()
}
function upUp() {
  if (!pressed.up) return
  pressed.up = false
  props.controls?.pressUp(Math.round(performance.now() - upStartedAt))
}
function upKeyDown(e: KeyboardEvent) {
  if (e.key === 'ArrowUp' && !e.repeat) upDown()
}
function upKeyUp(e: KeyboardEvent) {
  if (e.key === 'ArrowUp') upUp()
}
onMounted(() => {
  window.addEventListener('keydown', upKeyDown)
  window.addEventListener('keyup', upKeyUp)
})
onUnmounted(() => {
  window.removeEventListener('keydown', upKeyDown)
  window.removeEventListener('keyup', upKeyUp)
})
// kavana:end

// kavana:clause when:controls.pressDown
let downStartedAt = 0
function downDown() {
  if (pressed.down) return
  pressed.down = true
  downStartedAt = performance.now()
}
function downUp() {
  if (!pressed.down) return
  pressed.down = false
  props.controls?.pressDown(Math.round(performance.now() - downStartedAt))
}
function downKeyDown(e: KeyboardEvent) {
  if (e.key === 'ArrowDown' && !e.repeat) downDown()
}
function downKeyUp(e: KeyboardEvent) {
  if (e.key === 'ArrowDown') downUp()
}
onMounted(() => {
  window.addEventListener('keydown', downKeyDown)
  window.addEventListener('keyup', downKeyUp)
})
onUnmounted(() => {
  window.removeEventListener('keydown', downKeyDown)
  window.removeEventListener('keyup', downKeyUp)
})
// kavana:end

// kavana:clause when:controls.pressLeft
let leftStartedAt = 0
function leftDown() {
  if (pressed.left) return
  pressed.left = true
  leftStartedAt = performance.now()
}
function leftUp() {
  if (!pressed.left) return
  pressed.left = false
  props.controls?.pressLeft(Math.round(performance.now() - leftStartedAt))
}
function leftKeyDown(e: KeyboardEvent) {
  if (e.key === 'ArrowLeft' && !e.repeat) leftDown()
}
function leftKeyUp(e: KeyboardEvent) {
  if (e.key === 'ArrowLeft') leftUp()
}
onMounted(() => {
  window.addEventListener('keydown', leftKeyDown)
  window.addEventListener('keyup', leftKeyUp)
})
onUnmounted(() => {
  window.removeEventListener('keydown', leftKeyDown)
  window.removeEventListener('keyup', leftKeyUp)
})
// kavana:end

// kavana:clause when:controls.pressRight
let rightStartedAt = 0
function rightDown() {
  if (pressed.right) return
  pressed.right = true
  rightStartedAt = performance.now()
}
function rightUp() {
  if (!pressed.right) return
  pressed.right = false
  props.controls?.pressRight(Math.round(performance.now() - rightStartedAt))
}
function rightKeyDown(e: KeyboardEvent) {
  if (e.key === 'ArrowRight' && !e.repeat) rightDown()
}
function rightKeyUp(e: KeyboardEvent) {
  if (e.key === 'ArrowRight') rightUp()
}
onMounted(() => {
  window.addEventListener('keydown', rightKeyDown)
  window.addEventListener('keyup', rightKeyUp)
})
onUnmounted(() => {
  window.removeEventListener('keydown', rightKeyDown)
  window.removeEventListener('keyup', rightKeyUp)
})
// kavana:end
</script>

<template>
  <!-- kavana:clause composition -->
  <div class="flex justify-center">
    <!-- kavana:clause webpart:1 -->
    <div class="grid grid-cols-3 gap-3 w-fit">
      <button type="button" aria-label="Up" class="arrow row-start-1 col-start-2 flex items-center justify-center w-20 h-20 rounded-full bg-primary text-background text-2xl font-bold" :class="{ held: pressed.up }" @pointerdown="upDown" @pointerup="upUp" @pointerleave="upUp">▲</button>
      <button type="button" aria-label="Left" class="arrow row-start-2 col-start-1 flex items-center justify-center w-20 h-20 rounded-full bg-primary text-background text-2xl font-bold" :class="{ held: pressed.left }" @pointerdown="leftDown" @pointerup="leftUp" @pointerleave="leftUp">◀</button>
      <button type="button" aria-label="Down" class="arrow row-start-2 col-start-2 flex items-center justify-center w-20 h-20 rounded-full bg-primary text-background text-2xl font-bold" :class="{ held: pressed.down }" @pointerdown="downDown" @pointerup="downUp" @pointerleave="downUp">▼</button>
      <button type="button" aria-label="Right" class="arrow row-start-2 col-start-3 flex items-center justify-center w-20 h-20 rounded-full bg-primary text-background text-2xl font-bold" :class="{ held: pressed.right }" @pointerdown="rightDown" @pointerup="rightUp" @pointerleave="rightUp">▶</button>
    </div>
    <!-- kavana:end -->
  </div>
  <!-- kavana:end -->
</template>

<style scoped>
/* kavana:clause webpart:1 */
.arrow {
  transition: transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1), background-color 0.15s;
}
.arrow.held {
  transform: scale(0.85);
  background-color: var(--color-accent);
}
/* kavana:end */
</style>
