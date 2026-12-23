<!-- kavana:unit site -->
<script setup lang="ts">
import { ref } from 'vue'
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

// The function runs first; the page opens only when it has ended without a failure.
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
  if (props.target) router.push({ name: props.target })
}
// kavana:end
</script>

<template>
  <!-- kavana:clause WebpartsCommon.Button -->
  <div class="w-full">
    <button
      type="button"
      class="inline-flex items-center gap-2 px-7 py-3 rounded-site text-lg font-bold break-words transition duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:-translate-y-0.5 active:scale-95 disabled:opacity-60 disabled:cursor-wait focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      :class="{
        'bg-primary text-background': style === 'primary',
        'bg-primary/20 text-ink': style === 'secondary',
        'text-primary underline-offset-4 hover:underline': style === 'ghost',
      }"
      :disabled="busy"
      :aria-busy="busy ? 'true' : undefined"
      @click="press"
    >
      {{ label }}
      <span v-if="busy" class="inline-block size-2 rounded-full bg-current animate-pulse" aria-hidden="true"></span>
      <span v-if="failed" class="text-base font-normal">Could not finish</span>
    </button>
  </div>
  <!-- kavana:end -->
</template>
