// kavana:unit site
// kavana:clause routes
import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', name: 'Home', component: () => import('./pages/Home.vue') },
    { path: '/play', name: 'Play', component: () => import('./pages/Play.vue') },
    { path: '/about', name: 'About', component: () => import('./pages/About.vue') },
  ],
})

router.afterEach((to) => {
  document.title = String(to.name) + ' · BananaDisco'
})

export default router
// kavana:end
