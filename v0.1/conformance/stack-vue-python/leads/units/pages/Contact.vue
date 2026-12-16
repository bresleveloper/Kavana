<!-- kavana:unit page:Contact -->
<script setup lang="ts">
import Heading from '@/library/Heading.vue'
import Form from '@/library/Form.vue'
</script>

<template>
  <!-- kavana:clause composition -->
  <div class="mx-auto w-full max-w-4xl px-6 py-8 flex flex-col gap-8">
    <Heading text="Write to us" :level="1" />
    <Form title="Tell us what you need" collects="Lead" :callbacks="['saveTheLead']" thanks="Thank you." />
  </div>
  <!-- kavana:end -->
</template>
