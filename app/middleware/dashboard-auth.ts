export default defineNuxtRouteMiddleware(async (to) => {
  const { data, error } = await useFetch('/api/me')
  if (error.value || !data.value?.user) return navigateTo(`/login?redirect=${encodeURIComponent(to.fullPath)}`)
  if (!data.value.store && !data.value.isPlatformAdmin && to.path !== '/onboarding') return navigateTo('/onboarding')
})
