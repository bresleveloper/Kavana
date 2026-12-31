<!-- kavana:unit site -->
<script setup lang="ts">
// kavana:clause WebpartsCommon.Button
import { useRouter } from 'vue-router'

const props = withDefaults(defineProps<{
  label: string
  target?: string
  onClick?: string
  style?: 'primary' | 'secondary' | 'ghost'
}>(), { style: 'primary' })

const router = useRouter()

function press() {
  if (props.target) router.push({ name: props.target })
}
// kavana:end
</script>

<template>
  <!-- kavana:clause WebpartsCommon.Button -->
  <button type="button" class="px-4 py-2 rounded-site bg-primary text-background font-bold" @click="press">{{ label }}</button>
  <!-- kavana:end -->
</template>
