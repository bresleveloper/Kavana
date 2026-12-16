<!-- kavana:unit webpart:Banana -->
<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import { signals } from '@/kavana/signals'
import { type I_ArrowControl, I_ArrowControlSignals } from '@/contracts/I_ArrowControl'

// kavana:clause signature
const on = signals<I_ArrowControl>(I_ArrowControlSignals)
defineExpose(on.api)
// kavana:end

// kavana:clause webpart:1
// One layer around the drawing for each kind of move, so that a jump, a duck and a step can overlap.
const jumper = useTemplateRef<HTMLElement>('jumper')
const ducker = useTemplateRef<HTMLElement>('ducker')
const dancer = useTemplateRef<HTMLElement>('dancer')

// Where the banana stands, in px from the middle of the stage.
const x = ref(0)
const STEP = 30
const EDGE = 90
const STEP_MS = 300

// How many moves are under way. The banana sways only when there are none.
const moves = ref(0)

function move(layer: HTMLElement | null, frames: Keyframe[], ms: number) {
  if (!layer) return
  moves.value++
  layer.animate(frames, ms).onfinish = () => moves.value--
}
// kavana:end

// kavana:clause on:pressUp
on.one('pressUp', (duration) => {
  // From 0 for the shortest tap to 1 for a press of 1.5 seconds or longer.
  const power = Math.min(1, duration / 1500)
  const height = 20 + 120 * power
  move(jumper.value, [
    { transform: 'translateY(0)', easing: 'cubic-bezier(0.33, 1, 0.68, 1)' },
    { transform: `translateY(-${height}px)`, easing: 'cubic-bezier(0.32, 0, 0.67, 0)' },
    { transform: 'translateY(0)' },
  ], 450 + 350 * power)
})
// kavana:end

// kavana:clause on:pressDown
on.one('pressDown', () => {
  move(ducker.value, [
    { transform: 'scale(1, 1)' },
    { transform: 'scale(1.2, 0.5)', offset: 0.2 },
    { transform: 'scale(1.2, 0.5)', offset: 0.7 },
    { transform: 'scale(0.9, 1.12)', offset: 0.85 },
    { transform: 'scale(1, 1)' },
  ], 700)
})
// kavana:end

// kavana:clause on:pressLeft
on.one('pressLeft', () => {
  if (x.value <= -EDGE) return
  x.value -= STEP
  move(dancer.value, [
    { transform: 'translateY(0) rotate(0deg)' },
    { transform: 'translateY(-14px) rotate(-14deg)' },
    { transform: 'translateY(0) rotate(0deg)' },
  ], STEP_MS)
})
// kavana:end

// kavana:clause on:pressRight
on.one('pressRight', () => {
  if (x.value >= EDGE) return
  x.value += STEP
  move(dancer.value, [
    { transform: 'translateY(0) rotate(0deg)' },
    { transform: 'translateY(-14px) rotate(14deg)' },
    { transform: 'translateY(0) rotate(0deg)' },
  ], STEP_MS)
})
// kavana:end

// kavana:clause on:pressLeft+pressRight
on.together(['pressLeft', 'pressRight'], () => {
  // One pirouette on the spot. The same functions in every keyframe keep the full turn, and
  // 'add' lays it over a move already running on this layer instead of snapping back to 0deg.
  move(dancer.value, [
    { transform: 'translateY(0px) rotateY(0deg)', composite: 'add', easing: 'cubic-bezier(0.32, 0, 0.67, 0)' },
    { transform: 'translateY(-16px) rotateY(180deg)', composite: 'add', easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' },
    { transform: 'translateY(0px) rotateY(360deg)', composite: 'add' },
  ], 1000)
})
// kavana:end
</script>

<template>
  <!-- kavana:clause composition -->
  <div class="flex justify-center py-8">
    <!-- kavana:clause webpart:1 -->
    <div class="stage" role="img" aria-label="A cheerful banana on a small round stage">
      <div class="platform"></div>
      <div class="walker" :style="{ transform: `translateX(${x}px)` }">
        <div ref="jumper" class="layer">
          <div ref="ducker" class="layer">
            <div ref="dancer" class="layer">
              <svg class="layer banana" :class="{ busy: moves > 0 }" viewBox="0 0 64 100">
                <!-- stem -->
                <path class="fill-primary/60" d="M44.5 12 L46 3 Q49.5 1 53 3 L54 12 Z" />
                <!-- body, shade and tip -->
                <path class="fill-primary" d="M44 11 C38 28 12 36 12 60 C12 84 32 99 56 97 C61 96 61 89 56 88 C48 84 46 72 48 56 C50 38 57 26 54 11 Z" />
                <path class="fill-none stroke-background/20" stroke-width="2.5" stroke-linecap="round" d="M17 72 C22 83 32 91 46 93" />
                <ellipse class="fill-background/60" cx="57.5" cy="92.5" rx="2.3" ry="3.5" />
                <!-- eyes -->
                <circle class="fill-background" cx="24" cy="49" r="4" />
                <circle class="fill-background" cx="38" cy="49" r="4" />
                <circle class="fill-ink" cx="25.4" cy="47.6" r="1.4" />
                <circle class="fill-ink" cx="39.4" cy="47.6" r="1.4" />
                <!-- cheeks -->
                <circle class="fill-accent/70" cx="18" cy="58" r="3" />
                <circle class="fill-accent/70" cx="43.5" cy="57" r="3" />
                <!-- open smile and tongue -->
                <path class="fill-background" d="M23 59 Q31 63 39 59 Q38 72 31 72 Q24 72 23 59 Z" />
                <path class="fill-accent" d="M26 69.5 Q31 64.5 36 69.5 Q34 72 31 72 Q28 72 26 69.5 Z" />
              </svg>
            </div>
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
.stage {
  position: relative;
  width: 300px;
  height: 300px;
  background: radial-gradient(circle at 50% 75%, color-mix(in srgb, var(--color-primary) 18%, transparent), transparent 60%);
}
.platform {
  position: absolute;
  left: 20px;
  bottom: 28px;
  width: 260px;
  height: 44px;
  border: 3px solid var(--color-primary);
  border-radius: 50%;
  background: var(--color-accent);
  box-shadow:
    0 12px 0 color-mix(in srgb, var(--color-accent) 50%, transparent),
    0 12px 32px color-mix(in srgb, var(--color-accent) 60%, transparent);
}
.walker {
  position: absolute;
  left: calc(50% - 32px);
  bottom: 48px;
  width: 64px;
  height: 100px;
  transition: transform 0.3s ease-in-out;
}
.layer {
  display: block;
  width: 100%;
  height: 100%;
  transform-origin: 50% 100%;
}
.banana {
  animation: sway 3s ease-in-out infinite;
}
.banana.busy {
  animation-play-state: paused;
}
@keyframes sway {
  0%, 100% { transform: rotate(-4deg); }
  50% { transform: rotate(4deg); }
}
/* kavana:end */
</style>
