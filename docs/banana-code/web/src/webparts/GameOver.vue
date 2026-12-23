<!-- kavana:unit webpart:GameOver -->
<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import { signals } from '@/kavana/signals'
import { readApi, tableApi } from '@/kavana/api'
import type { I_Board } from '@/contracts/I_Board'
import { type I_GameEnd, I_GameEndSignals } from '@/contracts/I_GameEnd'

// kavana:clause signature
const props = defineProps<{
  board: I_Board | null
}>()
const on = signals<I_GameEnd>(I_GameEndSignals)
defineExpose(on.api)
// kavana:end

// kavana:clause webpart:1
const popup = useTemplateRef<HTMLDialogElement>('popup')
// counts the games, so that a late answer about an earlier game changes nothing
const round = ref(0)
const score = ref(0)
const record = ref('')
const chosen = ref(0)
const trouble = ref('')

function openPopup() {
  if (!popup.value?.open) popup.value?.showModal()
}

function closePopup() {
  popup.value?.close()
}
// kavana:end

// kavana:clause on:gameOver
on.one('gameOver', async (points) => {
  const game = ++round.value
  score.value = points
  chosen.value = 0
  trouble.value = ''
  record.value = 'Looking up the top score...'
  openPopup()
  try {
    const top = (await readApi('getTopScoreHolder')) as { name: string; points: number } | null
    if (game === round.value) {
      record.value = top ? `Top score: ${top.points} by ${top.name}` : 'No scores yet.'
    }
  } catch {
    if (game === round.value) record.value = 'The top score did not load.'
  }
})
// kavana:end

// kavana:clause when:board.changed
const ratings = tableApi('Ratings')

async function rate(stars: number) {
  if (chosen.value) return
  const game = round.value
  chosen.value = stars
  trouble.value = ''
  let saved = false
  try {
    saved = (await ratings.add({ stars, given: new Date().toISOString() })).ok
  } catch {
    saved = false
  }
  if (saved) {
    props.board?.changed()
  } else if (game === round.value) {
    chosen.value = 0
    trouble.value = 'Your rating was not saved. Try again.'
  }
}
// kavana:end
</script>

<template>
  <!-- kavana:clause composition -->
  <!-- kavana:clause webpart:1 -->
  <dialog
    ref="popup"
    class="popup m-auto w-[min(24rem,calc(100%-2rem))] rounded-site border-4 border-primary bg-background p-0 text-ink backdrop:bg-background/80"
    aria-label="Game over"
    @cancel.prevent
    @keydown.esc.prevent
    @keydown.stop
    @keyup.stop
    @keypress.stop
    @click.stop
    @dblclick.stop
    @pointerdown.stop
    @pointerup.stop
    @mousedown.stop
    @mouseup.stop
    @touchstart.stop
    @touchend.stop
  >
    <div class="flex flex-col items-center gap-4 p-6 text-center outline-none" tabindex="-1" autofocus>
      <h2 class="text-3xl font-bold text-accent">Game over</h2>
      <p class="text-4xl font-bold text-primary" data-score>{{ score }} {{ score === 1 ? 'point' : 'points' }}</p>
      <p class="break-words" aria-live="polite" data-record>{{ record }}</p>
      <div class="flex justify-center gap-1" role="group" aria-label="Rate the game">
        <button
          v-for="n in 5"
          :key="n"
          type="button"
          class="star rounded-site px-1 text-4xl leading-none text-primary focus-visible:outline-4 focus-visible:outline-accent"
          :class="chosen ? 'cursor-default' : 'cursor-pointer hover:scale-125'"
          :aria-label="n === 1 ? '1 star' : `${n} stars`"
          :aria-pressed="n <= chosen"
          :aria-disabled="chosen > 0"
          :data-star="n"
          @click="rate(n)"
        >{{ n <= chosen ? '★' : '☆' }}</button>
      </div>
      <p v-if="trouble" class="text-accent" role="alert">{{ trouble }}</p>
      <button
        type="button"
        class="close cursor-pointer rounded-site border-b-4 border-accent bg-primary px-8 py-3 text-lg font-bold text-background focus-visible:outline-4 focus-visible:outline-accent"
        data-close
        @click="closePopup"
      >Close</button>
    </div>
  </dialog>
  <!-- kavana:end -->
  <!-- kavana:end -->
</template>

<style scoped>
/* kavana:clause webpart:1 */
.popup[open] {
  animation: pop 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.star,
.close {
  transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.close:hover {
  transform: translateY(-2px);
}

.close:active {
  transform: translateY(2px);
}

@keyframes pop {
  from {
    opacity: 0;
    transform: scale(0.7);
  }
}
/* kavana:end */
</style>
