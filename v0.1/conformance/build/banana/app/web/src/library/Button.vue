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
const working = ref(false)
const failed = ref(false)

const looks = {
  primary: 'bg-primary text-background border-2 border-primary',
  secondary: 'bg-primary/20 text-primary border-2 border-primary',
  ghost: 'text-primary hover:underline',
}

// The function runs first; the page opens only when the function has ended without a failure
async function press() {
  if (working.value) return
  failed.value = false
  if (props.onClick) {
    working.value = true
    try {
      await runFunction(props.onClick, {})
    } catch {
      failed.value = true
      return
    } finally {
      working.value = false
    }
  }
  if (props.target) void router.push({ name: props.target })
}
// kavana:end
</script>

<template>
  <!-- kavana:clause WebpartsCommon.Button -->
  <button
    type="button"
    class="inline-flex items-center justify-center gap-2 rounded-site px-6 py-3 text-lg font-bold transition duration-200 [transition-timing-function:cubic-bezier(0.34,1.56,0.64,1)] hover:-translate-y-0.5 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-wait disabled:opacity-70 disabled:translate-y-0"
    :class="looks[props.style]"
    :disabled="working"
    :aria-busy="working"
    @click="press"
  >
    <span v-if="working" aria-hidden="true" class="inline-block size-3 rounded-full bg-current animate-bounce"></span>
    <span>{{ label }}</span>
    <span v-if="failed" role="status" class="text-sm">Failed, try again</span>
  </button>
  <!-- kavana:end -->
</template>
