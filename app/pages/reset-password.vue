<template>
  <main class="form-shell"><form class="form-card" @submit.prevent="submit">
    <span class="eyebrow">Securitatea contului</span><h1>Parolă nouă.</h1><p>Alege o parolă de cel puțin 8 caractere.</p>
    <div v-if="errorMessage" class="error-message">{{ errorMessage }}</div><div v-if="message" class="notice">{{ message }}</div>
    <div class="field"><label for="password">Parolă nouă</label><input id="password" v-model="password" type="password" minlength="8" maxlength="128" required autocomplete="new-password"></div>
    <button class="button" :disabled="busy || !token">Salvează parola</button>
  </form></main>
</template>

<script setup lang="ts">
import { authClient } from '../lib/auth-client'
const route = useRoute(); const token = typeof route.query.token === 'string' ? route.query.token : ''
const password = ref(''); const busy = ref(false); const message = ref(''); const errorMessage = ref('')
async function submit() {
  busy.value = true; errorMessage.value = ''; message.value = ''
  const { error } = await authClient.resetPassword({ newPassword: password.value, token })
  busy.value = false
  if (error) errorMessage.value = 'Linkul a expirat sau nu mai este valid.'
  else { message.value = 'Parola a fost actualizată.'; await navigateTo('/login') }
}
</script>
