<!-- kavana:unit webpart:Arrows -->
<script setup lang="ts">
import { onUnmounted, reactive } from 'vue'
import type { I_ArrowControl } from '@/contracts/I_ArrowControl'

// kavana:clause signature
const props = defineProps<{
  controls: I_ArrowControl | null
}>()
// kavana:end

// kavana:clause webpart:1
const held = reactive({ up: false, down: false, left: false, right: false })
// kavana:end

// kavana:clause when:controls.pressUp
let upStartedAt: number | null = null
function upPress() {
  if (upStartedAt !== null) return
  upStartedAt = performance.now()
  held.up = true
}
function upRelease() {
  if (upStartedAt === null) return
  const duration = Math.round(performance.now() - upStartedAt)
  upStartedAt = null
  held.up = false
  props.controls?.pressUp(duration)
}
function upKeyDown(e: KeyboardEvent) {
  if (e.key === 'ArrowUp') upPress()
}
function upKeyUp(e: KeyboardEvent) {
  if (e.key === 'ArrowUp') upRelease()
}
window.addEventListener('keydown', upKeyDown)
window.addEventListener('keyup', upKeyUp)
onUnmounted(() => {
  window.removeEventListener('keydown', upKeyDown)
  window.removeEventListener('keyup', upKeyUp)
})
// kavana:end

// kavana:clause when:controls.pressDown
let downStartedAt: number | null = null
function downPress() {
  if (downStartedAt !== null) return
  downStartedAt = performance.now()
  held.down = true
}
function downRelease() {
  if (downStartedAt === null) return
  const duration = Math.round(performance.now() - downStartedAt)
  downStartedAt = null
  held.down = false
  props.controls?.pressDown(duration)
}
function downKeyDown(e: KeyboardEvent) {
  if (e.key === 'ArrowDown') downPress()
}
function downKeyUp(e: KeyboardEvent) {
  if (e.key === 'ArrowDown') downRelease()
}
window.addEventListener('keydown', downKeyDown)
window.addEventListener('keyup', downKeyUp)
onUnmounted(() => {
  window.removeEventListener('keydown', downKeyDown)
  window.removeEventListener('keyup', downKeyUp)
})
// kavana:end

// kavana:clause when:controls.pressLeft
let leftStartedAt: number | null = null
function leftPress() {
  if (leftStartedAt !== null) return
  leftStartedAt = performance.now()
  held.left = true
}
function leftRelease() {
  if (leftStartedAt === null) return
  const duration = Math.round(performance.now() - leftStartedAt)
  leftStartedAt = null
  held.left = false
  props.controls?.pressLeft(duration)
}
function leftKeyDown(e: KeyboardEvent) {
  if (e.key === 'ArrowLeft') leftPress()
}
function leftKeyUp(e: KeyboardEvent) {
  if (e.key === 'ArrowLeft') leftRelease()
}
window.addEventListener('keydown', leftKeyDown)
window.addEventListener('keyup', leftKeyUp)
onUnmounted(() => {
  window.removeEventListener('keydown', leftKeyDown)
  window.removeEventListener('keyup', leftKeyUp)
})
// kavana:end

// kavana:clause when:controls.pressRight
let rightStartedAt: number | null = null
function rightPress() {
  if (rightStartedAt !== null) return
  rightStartedAt = performance.now()
  held.right = true
}
function rightRelease() {
  if (rightStartedAt === null) return
  const duration = Math.round(performance.now() - rightStartedAt)
  rightStartedAt = null
  held.right = false
  props.controls?.pressRight(duration)
}
function rightKeyDown(e: KeyboardEvent) {
  if (e.key === 'ArrowRight') rightPress()
}
function rightKeyUp(e: KeyboardEvent) {
  if (e.key === 'ArrowRight') rightRelease()
}
window.addEventListener('keydown', rightKeyDown)
window.addEventListener('keyup', rightKeyUp)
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
    <div class="flex flex-col items-center gap-3">
      <button
        type="button"
        aria-label="Up"
        data-up
        class="arrow w-20 h-20 rounded-full text-3xl font-bold text-background"
        :class="held.up ? 'bg-accent translate-y-1' : 'bg-primary'"
        @pointerdown="upPress"
        @pointerup="upRelease"
        @pointerleave="upRelease"
      >↑</button>
      <div class="flex gap-3">
        <button
          type="button"
          aria-label="Left"
          data-left
          class="arrow w-20 h-20 rounded-full text-3xl font-bold text-background"
          :class="held.left ? 'bg-accent translate-y-1' : 'bg-primary'"
          @pointerdown="leftPress"
          @pointerup="leftRelease"
          @pointerleave="leftRelease"
        >←</button>
        <button
          type="button"
          aria-label="Down"
          data-down
          class="arrow w-20 h-20 rounded-full text-3xl font-bold text-background"
          :class="held.down ? 'bg-accent translate-y-1' : 'bg-primary'"
          @pointerdown="downPress"
          @pointerup="downRelease"
          @pointerleave="downRelease"
        >↓</button>
        <button
          type="button"
          aria-label="Right"
          data-right
          class="arrow w-20 h-20 rounded-full text-3xl font-bold text-background"
          :class="held.right ? 'bg-accent translate-y-1' : 'bg-primary'"
          @pointerdown="rightPress"
          @pointerup="rightRelease"
          @pointerleave="rightRelease"
        >→</button>
      </div>
    </div>
    <!-- kavana:end -->
  </div>
  <!-- kavana:end -->
</template>

<style scoped>
/* kavana:clause webpart:1 */
.arrow {
  transition: transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1);
  touch-action: none;
  user-select: none;
}
/* kavana:end */
</style>
