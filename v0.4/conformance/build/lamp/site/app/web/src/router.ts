// kavana:unit site
// kavana:clause routes
import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', name: 'Room', component: () => import('./pages/Room.vue') },
    { path: '/help', name: 'Help', component: () => import('./pages/Help.vue') },
  ],
})

router.afterEach((to) => {
  document.title = String(to.name) + ' · LampRoom'
})

export default router
// kavana:end
