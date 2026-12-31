<!-- kavana:unit site -->
<script setup lang="ts">
// kavana:clause WebpartsCommon.Form
import { ref } from 'vue'
import { shapeOf, sendForm } from '@/kavana/forms'
import type { FieldRefusal } from '@/kavana/rules'

const props = withDefaults(defineProps<{
  collects: string
  callbacks: string[]
  title?: string
  submitLabel?: string
  thanks?: string
}>(), { submitLabel: 'Send' })

// the fields of the shape that the form collects, with their rules, from the file of rules that the tool writes
const shape = shapeOf(props.collects)
const values = ref<Record<string, string>>({})
const refused = ref<FieldRefusal[]>([])
const received = ref(false)
const busy = ref(false)

// The form is checked, and then handed to every callback together. While they run it cannot be sent again.
async function submit() {
  busy.value = true
  try {
    const sent = await sendForm(shape, values.value, props.callbacks)
    refused.value = sent.sent ? [] : sent.refused
    received.value = sent.sent
  } finally {
    busy.value = false
  }
}
// kavana:end
</script>

<template>
  <!-- kavana:clause WebpartsCommon.Form -->
  <p v-if="received" class="mx-auto w-full max-w-xl px-6 py-8">{{ thanks }}</p>
  <form v-else class="mx-auto w-full max-w-xl flex flex-col gap-4 px-6 py-8" @submit.prevent="submit">
    <h2 v-if="title" class="font-bold text-primary text-2xl">{{ title }}</h2>
    <label v-for="field in shape" :key="field.field" class="flex flex-col gap-1">
      <span>{{ field.field }}</span>
      <input v-model="values[field.field]" :type="field.type === 'email' ? 'email' : 'text'" class="border rounded-site px-3 py-2" />
      <span v-for="refusal in refused.filter((r) => r.field === field.field)" :key="refusal.rule" class="text-sm">{{ refusal.rule }}</span>
    </label>
    <button type="submit" :disabled="busy" class="px-4 py-2 rounded-site bg-primary text-background font-bold">{{ submitLabel }}</button>
  </form>
  <!-- kavana:end -->
</template>
