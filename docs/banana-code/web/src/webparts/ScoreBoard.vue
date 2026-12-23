<!-- kavana:unit webpart:ScoreBoard -->
<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
import { readApi } from '@/kavana/api'
import { signals } from '@/kavana/signals'
import { type I_Board, I_BoardSignals } from '@/contracts/I_Board'

// kavana:clause signature
const on = signals<I_Board>(I_BoardSignals)
defineExpose(on.api)
// kavana:end

// kavana:clause webpart:1
const topScore = ref<number | null>(null)
const weeklyScore = ref<number | null>(null)
const avgRating = ref<number | null>(null)
const loading = ref(false)
const failed = ref(false)
const bump = ref(false)

function shownNumber(value: number | null): string {
  return value === null ? '–' : String(value)
}

function shownRating(value: number | null): string {
  return value === null ? '–' : value.toFixed(1) + ' ★'
}

async function askTheNumbers() {
  loading.value = true
  failed.value = false
  try {
    const [top, weekly, rating] = await Promise.all([
      readApi('getTopScore'),
      readApi('getWeeklyScore'),
      readApi('getAvgRating'),
    ])
    topScore.value = top as number | null
    weeklyScore.value = weekly as number | null
    avgRating.value = rating as number | null
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}

onMounted(askTheNumbers)
// kavana:end

// kavana:clause on:changed
on.one('changed', async () => {
  loading.value = true
  failed.value = false
  try {
    const [top, weekly, rating] = await Promise.all([
      readApi('getTopScore'),
      readApi('getWeeklyScore'),
      readApi('getAvgRating'),
    ])
    topScore.value = top as number | null
    weeklyScore.value = weekly as number | null
    avgRating.value = rating as number | null
    bump.value = false
    await nextTick()
    bump.value = true
    setTimeout(() => { bump.value = false }, 450)
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
})
// kavana:end
</script>

<template>
  <!-- kavana:clause composition -->
  <div class="w-full">
    <!-- kavana:clause webpart:1 -->
    <div
      class="flex items-stretch divide-x divide-primary/30 rounded-site border-2 border-primary/40 bg-background px-2 py-3 text-ink transition-opacity"
      :class="{ 'opacity-60': loading, bump }"
    >
      <div class="flex flex-1 flex-col items-center px-3">
        <span class="text-2xl font-bold text-primary" data-top>{{ shownNumber(topScore) }}</span>
        <span class="text-xs text-ink/70">Highest score ever</span>
      </div>
      <div class="flex flex-1 flex-col items-center px-3">
        <span class="text-2xl font-bold text-primary" data-weekly>{{ shownNumber(weeklyScore) }}</span>
        <span class="text-xs text-ink/70">Highest this week</span>
      </div>
      <div class="flex flex-1 flex-col items-center px-3">
        <span class="text-2xl font-bold text-primary" data-rating>{{ shownRating(avgRating) }}</span>
        <span class="text-xs text-ink/70">Average rating</span>
      </div>
    </div>
    <p v-if="failed" class="pt-1 text-center text-xs text-accent">The scores did not load.</p>
    <!-- kavana:end -->
  </div>
  <!-- kavana:end -->
</template>

<style scoped>
/* kavana:clause on:changed */
.bump {
  animation: pop 0.45s cubic-bezier(0.34, 1.56, 0.64, 1);
}
@keyframes pop {
  0% { transform: scale(0.9); }
  100% { transform: scale(1); }
}
/* kavana:end */
</style>
