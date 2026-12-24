<!-- kavana:unit site -->
<script setup lang="ts">
import Navbar from '@/library/Navbar.vue'
import Footer from '@/library/Footer.vue'
</script>

<template>
  <!-- kavana:clause layout -->
  <div class="min-h-screen flex flex-col">
    <Navbar brand="Lead Desk" :links="['Contact']" />
    <main class="flex-1">
      <slot />
    </main>
    <Footer text="A test desk." />
  </div>
  <!-- kavana:end -->
</template>
