<template>
  <main class="form-shell"><form class="form-card" @submit.prevent="submit">
    <span class="eyebrow">Bun venit</span><h1>Autentificare.</h1><p>Intră în dashboardul magazinului tău.</p>
    <div v-if="errorMessage" class="error-message">{{ errorMessage }}</div>
    <div class="field"><label for="email">Email</label><input id="email" v-model="email" type="email" required autocomplete="email"></div>
    <div class="field"><label for="password">Parolă</label><input id="password" v-model="password" type="password" required autocomplete="current-password"></div>
    <button class="button" :disabled="busy">{{ busy ? 'Se verifică…' : 'Autentificare' }}</button>
    <p class="form-hint"><NuxtLink class="text-link" to="/forgot-password">Am uitat parola</NuxtLink> · Nu ai cont? <NuxtLink class="text-link" to="/signup">Creează unul</NuxtLink></p>
  </form></main>
</template>

<script setup lang="ts">
import { authClient } from '../lib/auth-client'
const route = useRoute(); const email = ref(''); const password = ref(''); const busy = ref(false); const errorMessage = ref('')
async function submit() {
  busy.value = true; errorMessage.value = ''
  const result = await authClient.signIn.email({ email: email.value.trim(), password: password.value })
  busy.value = false
  if (result.error) { errorMessage.value = result.error.status === 403 ? 'Confirmă mai întâi adresa de email.' : 'Emailul sau parola nu sunt corecte.'; return }
  try {
    const data = await $fetch<{ store: unknown; isPlatformAdmin: boolean }>('/api/me')
    const candidate = typeof route.query.redirect === 'string' ? route.query.redirect : ''
    const redirectUrl = candidate.startsWith('/') ? new URL(candidate, window.location.origin) : null
    const redirect = redirectUrl?.origin === window.location.origin ? `${redirectUrl.pathname}${redirectUrl.search}${redirectUrl.hash}` : data.isPlatformAdmin && !data.store ? '/platform-admin' : data.store ? '/dashboard' : '/onboarding'
    await navigateTo(redirect)
  } catch { await navigateTo('/onboarding') }
}
useSeoMeta({ title: 'Autentificare — ReelSalesLetter' })
</script>
