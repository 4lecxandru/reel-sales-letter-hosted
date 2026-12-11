<template>
  <main class="form-shell"><form class="form-card" @submit.prevent="submit">
    <span class="eyebrow">Securitatea contului</span><h1>Resetează parola.</h1><p>Trimitem instrucțiunile la adresa asociată contului.</p>
    <div v-if="message" class="notice">{{ message }}</div><div v-if="errorMessage" class="error-message">{{ errorMessage }}</div>
    <div class="field"><label for="email">Email</label><input id="email" v-model="email" type="email" required autocomplete="email"></div>
    <button class="button" :disabled="busy">Trimite linkul</button>
    <p class="form-hint"><NuxtLink class="text-link" to="/login">Înapoi la autentificare</NuxtLink></p>
  </form></main>
</template>

<script setup lang="ts">
import { authClient } from '../lib/auth-client'
const email = ref(''); const busy = ref(false); const message = ref(''); const errorMessage = ref('')
async function submit() {
  busy.value = true; errorMessage.value = ''; message.value = ''
  const { error } = await authClient.requestPasswordReset({ email: email.value.trim(), redirectTo: `${window.location.origin}/reset-password` })
  busy.value = false
  if (error) errorMessage.value = 'Nu am putut procesa solicitarea. Încearcă din nou.'
  else message.value = 'Dacă există un cont cu această adresă, primești în curând un link.'
}
</script>
