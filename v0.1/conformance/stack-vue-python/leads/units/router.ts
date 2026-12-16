// kavana:unit site
// kavana:clause routes
import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', name: 'Contact', component: () => import('./pages/Contact.vue') },
  ],
})

router.afterEach((to) => {
  document.title = String(to.name) + ' · LeadDesk'
})

export default router
// kavana:end
