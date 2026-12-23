<!-- kavana:unit page:Play -->
<script setup lang="ts">
import { useTemplateRef } from 'vue'
import Heading from '@/library/Heading.vue'
import ScoreBoard from '@/webparts/ScoreBoard.vue'
import GameOver from '@/webparts/GameOver.vue'
import BananaWalk from '@/webparts/BananaWalk.vue'

// kavana:clause composition
const board = useTemplateRef<InstanceType<typeof ScoreBoard>>('board')
const popup = useTemplateRef<InstanceType<typeof GameOver>>('popup')
// kavana:end
</script>

<template>
  <!-- kavana:clause composition -->
  <div class="mx-auto w-full max-w-4xl px-6 py-8 flex flex-col gap-8">
    <Heading text="The Banana Walks Home" />
    <ScoreBoard ref="board" />
    <GameOver ref="popup" :board="board" />
    <BananaWalk :after="popup" :board="board" />
  </div>
  <!-- kavana:end -->
</template>
