<template>
  <main class="form-shell"><form class="form-card" @submit.prevent="submit">
    <span class="eyebrow">Primul pas</span><h1>Creează contul.</h1><p>Confirmă emailul, apoi configurezi magazinul.</p>
    <div v-if="message" class="notice">{{ message }}</div><div v-if="errorMessage" class="error-message">{{ errorMessage }}</div>
    <div class="field"><label for="name">Numele tău</label><input id="name" v-model="name" required minlength="2" maxlength="120" autocomplete="name"></div>
    <div class="field"><label for="email">Email</label><input id="email" v-model="email" type="email" required maxlength="320" autocomplete="email"></div>
    <div class="field"><label for="password">Parolă</label><input id="password" v-model="password" type="password" required minlength="8" maxlength="128" autocomplete="new-password"></div>
    <button class="button" :disabled="busy">{{ busy ? 'Se trimite…' : 'Creează cont' }}</button>
    <p class="form-hint">Ai deja un cont? <NuxtLink class="text-link" to="/login">Autentificare</NuxtLink></p>
  </form></main>
</template>

<script setup lang="ts">
import { authClient } from '../lib/auth-client'
const name = ref(''); const email = ref(''); const password = ref('')
const busy = ref(false); const message = ref(''); const errorMessage = ref('')
async function submit() {
  busy.value = true; message.value = ''; errorMessage.value = ''
  const { error } = await authClient.signUp.email({ name: name.value.trim(), email: email.value.trim(), password: password.value, callbackURL: '/onboarding' })
  busy.value = false
  if (error) { errorMessage.value = error.message || 'Nu am putut crea contul.'; return }
  message.value = 'Ți-am trimis un email de verificare. Deschide linkul pentru a continua.'
  await navigateTo(`/verify-email?email=${encodeURIComponent(email.value.trim())}`)
}
useSeoMeta({ title: 'Creează cont — ReelSalesLetter' })
</script>
