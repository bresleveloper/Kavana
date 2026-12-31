<!-- kavana:unit site -->
<script setup lang="ts">
import Navbar from '@/library/Navbar.vue'
import Footer from '@/library/Footer.vue'
</script>

<template>
  <!-- kavana:clause layout -->
  <div class="min-h-screen flex flex-col">
    <Navbar brand="Lamp Room" :links="['Room', 'Help']" />
    <main class="flex-1">
      <slot />
    </main>
    <Footer text="A small room with one lamp." />
  </div>
  <!-- kavana:end -->
</template>
