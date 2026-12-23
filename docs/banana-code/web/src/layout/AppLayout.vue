<!-- kavana:unit site -->
<script setup lang="ts">
import Navbar from '@/library/Navbar.vue'
import Footer from '@/library/Footer.vue'
</script>

<template>
  <!-- kavana:clause layout -->
  <div class="min-h-screen flex flex-col">
    <Navbar brand="Banana Disco" :links="['Home', 'Play', 'About']" />
    <main class="flex-1">
      <slot />
    </main>
    <Footer text="Built from one page of Kavana." />
  </div>
  <!-- kavana:end -->
</template>
