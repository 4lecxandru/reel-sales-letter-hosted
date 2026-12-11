<template>
  <main class="form-shell"><section class="form-card">
    <span class="eyebrow">Verificare email</span><h1>Verifică-ți inboxul.</h1><p>Trimitem linkul de confirmare la <strong>{{ email || 'adresa introdusă' }}</strong>. După verificare, continuă la configurarea magazinului.</p>
    <div v-if="message" class="notice">{{ message }}</div><div v-if="errorMessage" class="error-message">{{ errorMessage }}</div>
    <button class="button secondary" :disabled="busy || !email" @click="resend">Retrimite emailul</button>
    <p class="form-hint"><NuxtLink class="text-link" to="/login">Înapoi la autentificare</NuxtLink></p>
  </section></main>
</template>

<script setup lang="ts">
import { authClient } from '../lib/auth-client'
const route = useRoute(); const email = typeof route.query.email === 'string' ? route.query.email : ''
const busy = ref(false); const message = ref(''); const errorMessage = ref('')
async function resend() {
  busy.value = true; message.value = ''; errorMessage.value = ''
  const { error } = await authClient.sendVerificationEmail({ email, callbackURL: '/onboarding' })
  busy.value = false
  if (error) errorMessage.value = 'Nu am putut retrimite mesajul. Încearcă din nou mai târziu.'
  else message.value = 'Dacă există un cont cu această adresă, am retrimis linkul de verificare.'
}
</script>
