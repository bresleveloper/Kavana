<!-- kavana:unit webpart:Banana -->
<script setup lang="ts">
import { ref } from 'vue'
import { signals } from '@/kavana/signals'
import { type I_ArrowControl, I_ArrowControlSignals } from '@/contracts/I_ArrowControl'

// kavana:clause signature
const on = signals<I_ArrowControl>(I_ArrowControlSignals)
defineExpose(on.api)
// kavana:end

// kavana:clause webpart:1
// Position of the banana on the stage, in pixels from the middle.
const x = ref(0)
// How high the banana is above the stage, in pixels.
const lift = ref(0)
const tilt = ref(0)
const ducking = ref(false)

const STEP = 48
const EDGE = 112
const HOP_MIN = 24
const HOP_MAX = 115
const HOLD_MAX = 1000

let jumpTimer: ReturnType<typeof setTimeout> | undefined
let duckTimer: ReturnType<typeof setTimeout> | undefined
let tiltTimer: ReturnType<typeof setTimeout> | undefined

function step(direction: -1 | 1) {
  x.value = Math.max(-EDGE, Math.min(EDGE, x.value + direction * STEP))
  tilt.value = direction * 10
  clearTimeout(tiltTimer)
  tiltTimer = setTimeout(() => { tilt.value = 0 }, 250)
}
// kavana:end

// kavana:clause on:pressUp
on.one('pressUp', (duration) => {
  const held = Math.max(0, Math.min(HOLD_MAX, duration))
  lift.value = HOP_MIN + (held / HOLD_MAX) * (HOP_MAX - HOP_MIN)
  clearTimeout(jumpTimer)
  jumpTimer = setTimeout(() => { lift.value = 0 }, 350)
})
// kavana:end

// kavana:clause on:pressDown
on.one('pressDown', () => {
  ducking.value = true
  clearTimeout(duckTimer)
  duckTimer = setTimeout(() => { ducking.value = false }, 450)
})
// kavana:end

// kavana:clause on:pressLeft
on.one('pressLeft', () => {
  step(-1)
})
// kavana:end

// kavana:clause on:pressRight
on.one('pressRight', () => {
  step(1)
})
// kavana:end

// kavana:clause on:pressLeft+pressRight
import { getCurrentInstance } from 'vue'

const spinOwner = getCurrentInstance()
const SPIN_MS = 600
let spinning: Animation | undefined

// The drawing of this banana: the first element after the start of the component.
function bananaDrawing(): Element | null {
  let node: Node | null = spinOwner?.proxy?.$el ?? null
  while (node && !(node instanceof Element)) node = node.nextSibling
  return node ? (node as Element).querySelector('[data-banana] svg') : null
}

on.together(['pressLeft', 'pressRight'], () => {
  const drawing = bananaDrawing()
  if (!drawing) return
  spinning?.cancel()
  // One clockwise turn on the spot, ending where it started, facing front.
  spinning = drawing.animate(
    [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }],
    { duration: SPIN_MS, easing: 'ease-in-out' },
  )
})
// kavana:end
</script>

<template>
  <!-- kavana:clause composition -->
  <div class="w-full flex justify-center">
    <!-- kavana:clause webpart:1 -->
    <div class="relative h-60 w-72 overflow-hidden rounded-site border-4 border-accent/40 bg-background" data-banana-stage>
      <div class="absolute bottom-3 left-1/2 h-8 w-64 -translate-x-1/2 rounded-[50%] bg-accent"></div>
      <div class="banana-mover absolute bottom-7 left-1/2 -ml-[30px] h-20 w-[60px]" :style="{ transform: `translate(${x}px, ${-lift}px) rotate(${tilt}deg)` }" data-banana>
        <div class="banana-body h-full w-full" :class="{ ducking }">
          <div class="banana-sway h-full w-full">
            <svg viewBox="0 0 60 80" class="h-full w-full" role="img" aria-label="A cheerful banana">
              <path class="fill-primary" d="M38 6 C52 12 56 40 44 64 C40 72 32 76 22 76 C14 76 12 70 18 66 C30 56 34 34 30 14 C29 8 34 4 38 6 Z" />
              <path class="fill-accent" d="M35 1 L41 3 L39 9 L33 7 Z" />
              <circle class="fill-background" cx="41" cy="34" r="2.6" />
              <circle class="fill-background" cx="50" cy="33" r="2.6" />
              <circle class="fill-accent opacity-60" cx="38" cy="42" r="2.6" />
              <circle class="fill-accent opacity-60" cx="52" cy="41" r="2.6" />
              <path class="fill-none stroke-background" stroke-width="2" stroke-linecap="round" d="M41 44 Q46 51 51 43" />
            </svg>
          </div>
        </div>
      </div>
    </div>
    <!-- kavana:end -->
  </div>
  <!-- kavana:end -->
</template>

<style scoped>
/* kavana:clause webpart:1 */
.banana-mover {
  transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.banana-body {
  transform-origin: 50% 100%;
  transition: transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.banana-body.ducking {
  transform: scaleY(0.5);
}
.banana-sway {
  transform-origin: 50% 100%;
  animation: banana-sway 3s ease-in-out infinite;
}
@keyframes banana-sway {
  0%, 100% { transform: rotate(-4deg); }
  50% { transform: rotate(4deg); }
}
/* kavana:end */
</style>
