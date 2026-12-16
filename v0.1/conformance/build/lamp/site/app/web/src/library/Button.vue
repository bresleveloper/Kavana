<!-- kavana:unit site -->
<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { runFunction } from '@/kavana/server'

// kavana:clause WebpartsCommon.Button
const props = withDefaults(defineProps<{
  label: string
  target?: string
  onClick?: string
  style?: 'primary' | 'secondary' | 'ghost'
}>(), { style: 'primary' })

const router = useRouter()
const busy = ref(false)
const failed = ref(false)

const looks = computed(() => {
  if (props.style === 'secondary') return 'bg-primary/20 text-ink hover:bg-primary/30'
  if (props.style === 'ghost') return 'text-primary hover:bg-primary/10'
  return 'bg-primary text-background hover:opacity-90'
})

async function press() {
  if (busy.value) return
  failed.value = false
  if (props.onClick) {
    busy.value = true
    try {
      await runFunction(props.onClick, {})
    } catch {
      failed.value = true
      return
    } finally {
      busy.value = false
    }
  }
  if (props.target) {
    router.push({ name: props.target })
  }
}
// kavana:end
</script>

<template>
  <!-- kavana:clause WebpartsCommon.Button -->
  <button type="button" class="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-site font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-wait disabled:opacity-60" :class="looks" :disabled="busy" :aria-busy="busy" @click="press">
    {{ failed ? 'Could not finish' : label }}
    <span v-if="busy" aria-hidden="true">...</span>
  </button>
  <!-- kavana:end -->
</template>
