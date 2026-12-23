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
// steps from the middle of the stage: below zero is to the left
const steps = ref(0)
// how many moves are running now; the banana sways only when there are none
const moving = ref(0)
const hop = useTemplateRef<HTMLElement>('hop')
const dance = useTemplateRef<HTMLElement>('dance')

// a new move on the same element takes the place of the one before it
function play(element: HTMLElement | null, frames: Keyframe[], time: number) {
  if (!element) return
  element.getAnimations().forEach((running) => running.cancel())
  moving.value++
  const move = element.animate(frames, { duration: time, easing: 'ease-in-out' })
  const done = () => { moving.value-- }
  move.onfinish = done
  move.oncancel = done
}
// kavana:end

// kavana:clause on:pressUp
on.one('pressUp', (duration) => {
  // the lift is in percent of the banana's height: 135 is almost the top of the stage
  const strength = Math.max(0, Math.min(1, duration / 1000))
  const lift = 25 + strength * 110
  play(hop.value, [
    { transform: 'translateY(0) scale(1, 1)' },
    { transform: 'translateY(0) scale(1.12, 0.85)', offset: 0.12 },
    { transform: `translateY(-${lift}%) scale(0.95, 1.08)`, offset: 0.5 },
    { transform: 'translateY(0) scale(1.15, 0.85)', offset: 0.88 },
    { transform: 'translateY(0) scale(1, 1)' },
  ], 450 + strength * 350)
})
// kavana:end

// kavana:clause on:pressDown
on.one('pressDown', () => {
  play(hop.value, [
    { transform: 'scale(1, 1)' },
    { transform: 'scale(1.25, 0.5)', offset: 0.2 },
    { transform: 'scale(1.25, 0.5)', offset: 0.72 },
    { transform: 'scale(0.92, 1.1)', offset: 0.88 },
    { transform: 'scale(1, 1)' },
  ], 800)
})
// kavana:end

// kavana:clause on:pressLeft
on.one('pressLeft', () => {
  if (steps.value <= -3) return
  steps.value--
  play(dance.value, [
    { transform: 'translateY(0) rotate(0deg)' },
    { transform: 'translateY(-14%) rotate(-14deg)', offset: 0.5 },
    { transform: 'translateY(0) rotate(0deg)' },
  ], 400)
})
// kavana:end

// kavana:clause on:pressRight
on.one('pressRight', () => {
  if (steps.value >= 3) return
  steps.value++
  play(dance.value, [
    { transform: 'translateY(0) rotate(0deg)' },
    { transform: 'translateY(-14%) rotate(14deg)', offset: 0.5 },
    { transform: 'translateY(0) rotate(0deg)' },
  ], 400)
})
// kavana:end
</script>

<template>
  <!-- kavana:clause composition -->
  <div class="w-full">
    <!-- kavana:clause webpart:1 -->
    <div class="relative mx-auto w-full max-w-sm aspect-square">
      <div class="stage-side absolute rounded-[50%] bg-accent/50"></div>
      <div class="stage-top absolute rounded-[50%] border-4 border-accent bg-accent/20"></div>
      <div class="spot absolute -translate-x-1/2" :style="{ left: 50 + steps * 11.5 + '%' }">
        <div ref="dance" class="part">
          <div ref="hop" class="part">
            <div class="part" :class="{ swaying: moving === 0 }">
              <svg class="h-full w-full overflow-visible" viewBox="5 0 80 120" role="img" aria-label="A cheerful banana">
                <path class="fill-primary/60" d="M38 18 L35 5 Q40 1 46 4 L45 14 Z" />
                <path class="fill-primary" d="M44 12 C66 26 75 56 68 82 C61 104 47 116 30 116 C19 116 15 108 24 102 C36 92 42 76 40 58 C39 42 35 30 38 18 C39 13 41 11 44 12 Z" />
                <path class="fill-none stroke-background/20" stroke-width="3" stroke-linecap="round" d="M62 78 C57 94 46 105 32 109" />
                <ellipse class="fill-background" cx="48" cy="48" rx="3.2" ry="4.5" />
                <ellipse class="fill-background" cx="61" cy="48" rx="3.2" ry="4.5" />
                <circle class="fill-ink" cx="49" cy="46" r="1.3" />
                <circle class="fill-ink" cx="62" cy="46" r="1.3" />
                <circle class="fill-accent/70" cx="45" cy="58" r="3.5" />
                <circle class="fill-accent/70" cx="66" cy="58" r="3.5" />
                <path class="fill-none stroke-background" stroke-width="2.5" stroke-linecap="round" d="M49 58 Q55.5 67 62 58" />
                <ellipse class="fill-accent" cx="29" cy="115" rx="9" ry="5" />
                <ellipse class="fill-accent" cx="49" cy="115" rx="9" ry="5" />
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
.stage-top,
.stage-side {
  left: 4%;
  width: 92%;
  height: 14%;
}
.stage-top {
  bottom: 9%;
}
.stage-side {
  bottom: 3%;
}
/* the banana is a third as tall as the stage */
.spot {
  bottom: 16%;
  width: 22.222%;
  height: 33.333%;
  transition: left 0.4s cubic-bezier(0.34, 1.4, 0.64, 1);
}
.part {
  width: 100%;
  height: 100%;
  transform-origin: 50% 100%;
}
.swaying {
  animation: sway 3s ease-in-out infinite;
}
@keyframes sway {
  0%, 50%, 100% { transform: rotate(0deg); }
  25% { transform: rotate(-5deg); }
  75% { transform: rotate(5deg); }
}
/* kavana:end */
</style>
