<!-- kavana:unit webpart:Arrows -->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, reactive } from 'vue'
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
let upSince: number | null = null

function startUp(e?: PointerEvent) {
  if (upSince !== null) return
  upSince = performance.now()
  pressed.up = true
  if (e?.pointerType === 'touch') {
    // Release the touch capture the browser gives the element, so pointerleave fires when the finger slides off.
    const touched = e.target as Element
    touched.addEventListener('gotpointercapture', (ev) => touched.releasePointerCapture((ev as PointerEvent).pointerId), { once: true })
  }
}

function stopUp() {
  if (upSince === null) return
  const duration = Math.round(performance.now() - upSince)
  upSince = null
  pressed.up = false
  props.controls?.pressUp(duration)
}

function upKeyDown(e: KeyboardEvent) {
  const el = e.target as HTMLElement
  if (e.key !== 'ArrowUp' || el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return
  if (!e.altKey && !e.ctrlKey && !e.metaKey) e.preventDefault()
  if (e.repeat) return
  startUp()
}

function upKeyUp(e: KeyboardEvent) {
  if (e.key === 'ArrowUp') stopUp()
}

onMounted(() => {
  window.addEventListener('keydown', upKeyDown)
  window.addEventListener('keyup', upKeyUp)
  window.addEventListener('blur', stopUp)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', upKeyDown)
  window.removeEventListener('keyup', upKeyUp)
  window.removeEventListener('blur', stopUp)
})
// kavana:end

// kavana:clause when:controls.pressDown
let downSince: number | null = null

function startDown(e?: PointerEvent) {
  if (downSince !== null) return
  downSince = performance.now()
  pressed.down = true
  if (e?.pointerType === 'touch') {
    // Release the touch capture the browser gives the element, so pointerleave fires when the finger slides off.
    const touched = e.target as Element
    touched.addEventListener('gotpointercapture', (ev) => touched.releasePointerCapture((ev as PointerEvent).pointerId), { once: true })
  }
}

function stopDown() {
  if (downSince === null) return
  const duration = Math.round(performance.now() - downSince)
  downSince = null
  pressed.down = false
  props.controls?.pressDown(duration)
}

function downKeyDown(e: KeyboardEvent) {
  const el = e.target as HTMLElement
  if (e.key !== 'ArrowDown' || el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return
  if (!e.altKey && !e.ctrlKey && !e.metaKey) e.preventDefault()
  if (e.repeat) return
  startDown()
}

function downKeyUp(e: KeyboardEvent) {
  if (e.key === 'ArrowDown') stopDown()
}

onMounted(() => {
  window.addEventListener('keydown', downKeyDown)
  window.addEventListener('keyup', downKeyUp)
  window.addEventListener('blur', stopDown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', downKeyDown)
  window.removeEventListener('keyup', downKeyUp)
  window.removeEventListener('blur', stopDown)
})
// kavana:end

// kavana:clause when:controls.pressLeft
let leftSince: number | null = null

function startLeft(e?: PointerEvent) {
  if (leftSince !== null) return
  leftSince = performance.now()
  pressed.left = true
  if (e?.pointerType === 'touch') {
    // Release the touch capture the browser gives the element, so pointerleave fires when the finger slides off.
    const touched = e.target as Element
    touched.addEventListener('gotpointercapture', (ev) => touched.releasePointerCapture((ev as PointerEvent).pointerId), { once: true })
  }
}

function stopLeft() {
  if (leftSince === null) return
  const duration = Math.round(performance.now() - leftSince)
  leftSince = null
  pressed.left = false
  props.controls?.pressLeft(duration)
}

function leftKeyDown(e: KeyboardEvent) {
  const el = e.target as HTMLElement
  if (e.key !== 'ArrowLeft' || el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return
  if (!e.altKey && !e.ctrlKey && !e.metaKey) e.preventDefault()
  if (e.repeat) return
  startLeft()
}

function leftKeyUp(e: KeyboardEvent) {
  if (e.key === 'ArrowLeft') stopLeft()
}

onMounted(() => {
  window.addEventListener('keydown', leftKeyDown)
  window.addEventListener('keyup', leftKeyUp)
  window.addEventListener('blur', stopLeft)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', leftKeyDown)
  window.removeEventListener('keyup', leftKeyUp)
  window.removeEventListener('blur', stopLeft)
})
// kavana:end

// kavana:clause when:controls.pressRight
let rightSince: number | null = null

function startRight(e?: PointerEvent) {
  if (rightSince !== null) return
  rightSince = performance.now()
  pressed.right = true
  if (e?.pointerType === 'touch') {
    // Release the touch capture the browser gives the element, so pointerleave fires when the finger slides off.
    const touched = e.target as Element
    touched.addEventListener('gotpointercapture', (ev) => touched.releasePointerCapture((ev as PointerEvent).pointerId), { once: true })
  }
}

function stopRight() {
  if (rightSince === null) return
  const duration = Math.round(performance.now() - rightSince)
  rightSince = null
  pressed.right = false
  props.controls?.pressRight(duration)
}

function rightKeyDown(e: KeyboardEvent) {
  const el = e.target as HTMLElement
  if (e.key !== 'ArrowRight' || el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return
  if (!e.altKey && !e.ctrlKey && !e.metaKey) e.preventDefault()
  if (e.repeat) return
  startRight()
}

function rightKeyUp(e: KeyboardEvent) {
  if (e.key === 'ArrowRight') stopRight()
}

onMounted(() => {
  window.addEventListener('keydown', rightKeyDown)
  window.addEventListener('keyup', rightKeyUp)
  window.addEventListener('blur', stopRight)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', rightKeyDown)
  window.removeEventListener('keyup', rightKeyUp)
  window.removeEventListener('blur', stopRight)
})
// kavana:end
</script>

<template>
  <!-- kavana:clause composition -->
  <div class="flex justify-center py-8">
    <!-- kavana:clause webpart:1 -->
    <div class="grid grid-cols-3 justify-items-center gap-3 select-none">
      <!-- Only the inner face moves when held. The button listens for the pointer, so it must stay still. -->
      <button
        type="button"
        aria-label="Up arrow"
        class="col-start-2 row-start-1 size-20 cursor-pointer touch-none rounded-full text-background focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
        @pointerdown.left="startUp"
        @pointerup="stopUp"
        @pointerleave="stopUp"
        @pointercancel="stopUp"
      >
        <span
          class="pointer-events-none flex size-full items-center justify-center rounded-full transition duration-150 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
          :class="pressed.up ? 'translate-y-1.5 bg-accent shadow-none' : 'bg-primary shadow-[0_6px_0_var(--color-accent)]'"
        >
          <svg viewBox="0 0 24 24" class="size-8" fill="currentColor" aria-hidden="true"><path d="M12 5 20 19H4Z" /></svg>
        </span>
      </button>
      <button
        type="button"
        aria-label="Left arrow"
        class="col-start-1 row-start-2 size-20 cursor-pointer touch-none rounded-full text-background focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
        @pointerdown.left="startLeft"
        @pointerup="stopLeft"
        @pointerleave="stopLeft"
        @pointercancel="stopLeft"
      >
        <span
          class="pointer-events-none flex size-full items-center justify-center rounded-full transition duration-150 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
          :class="pressed.left ? 'translate-y-1.5 bg-accent shadow-none' : 'bg-primary shadow-[0_6px_0_var(--color-accent)]'"
        >
          <svg viewBox="0 0 24 24" class="size-8 -rotate-90" fill="currentColor" aria-hidden="true"><path d="M12 5 20 19H4Z" /></svg>
        </span>
      </button>
      <button
        type="button"
        aria-label="Down arrow"
        class="col-start-2 row-start-2 size-20 cursor-pointer touch-none rounded-full text-background focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
        @pointerdown.left="startDown"
        @pointerup="stopDown"
        @pointerleave="stopDown"
        @pointercancel="stopDown"
      >
        <span
          class="pointer-events-none flex size-full items-center justify-center rounded-full transition duration-150 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
          :class="pressed.down ? 'translate-y-1.5 bg-accent shadow-none' : 'bg-primary shadow-[0_6px_0_var(--color-accent)]'"
        >
          <svg viewBox="0 0 24 24" class="size-8 rotate-180" fill="currentColor" aria-hidden="true"><path d="M12 5 20 19H4Z" /></svg>
        </span>
      </button>
      <button
        type="button"
        aria-label="Right arrow"
        class="col-start-3 row-start-2 size-20 cursor-pointer touch-none rounded-full text-background focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
        @pointerdown.left="startRight"
        @pointerup="stopRight"
        @pointerleave="stopRight"
        @pointercancel="stopRight"
      >
        <span
          class="pointer-events-none flex size-full items-center justify-center rounded-full transition duration-150 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
          :class="pressed.right ? 'translate-y-1.5 bg-accent shadow-none' : 'bg-primary shadow-[0_6px_0_var(--color-accent)]'"
        >
          <svg viewBox="0 0 24 24" class="size-8 rotate-90" fill="currentColor" aria-hidden="true"><path d="M12 5 20 19H4Z" /></svg>
        </span>
      </button>
    </div>
    <!-- kavana:end -->
  </div>
  <!-- kavana:end -->
</template>
