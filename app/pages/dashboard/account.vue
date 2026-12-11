<template>
  <div class="form-shell wide" style="margin:0 auto">
    <header class="dash-title"><div><span class="eyebrow">Profil și securitate</span><h1>Contul tău</h1><p>Schimbarea parolei cere parola actuală și poate revoca celelalte sesiuni.</p></div></header>
    <section class="form-card">
      <form class="form-card" @submit.prevent="updateProfile" style="margin-bottom:16px">
        <h2>Profil</h2><p>{{ user?.email }}</p>
        <div class="field"><label for="name">Nume afișat</label><input id="name" v-model="displayName" required minlength="2" maxlength="120" autocomplete="name"></div>
        <button class="button secondary" :disabled="profileBusy">Salvează profilul</button>
      </form>
      <div v-if="message" class="notice">{{ message }}</div><div v-if="errorMessage" class="error-message">{{ errorMessage }}</div>
      <form @submit.prevent="changePassword">
        <div class="field"><label for="current">Parola actuală</label><input id="current" v-model="form.currentPassword" type="password" required autocomplete="current-password"></div>
        <div class="field"><label for="new">Parolă nouă</label><input id="new" v-model="form.newPassword" type="password" required minlength="8" autocomplete="new-password"></div>
        <button class="button" :disabled="busy">Actualizează parola</button>
      </form>
    </section>
  </div>
</template>

<script setup lang="ts">
import { authClient } from '../../lib/auth-client'
definePageMeta({ layout: 'dashboard', middleware: 'dashboard-auth' })
const { data } = await useFetch<any>('/api/me'); const user = computed(() => data.value?.user)
const displayName = ref(''); watch(user, (value) => { if (value) displayName.value = value.name }, { immediate: true })
const form = reactive({ currentPassword: '', newPassword: '' }); const busy = ref(false); const message = ref(''); const errorMessage = ref('')
const profileBusy = ref(false)
async function updateProfile() { profileBusy.value = true; message.value = ''; errorMessage.value = ''; const { error } = await authClient.updateUser({ name: displayName.value.trim() }); profileBusy.value = false; if (error) errorMessage.value = error.message || 'Nu am putut actualiza profilul.'; else { message.value = 'Profilul a fost actualizat.'; await refreshNuxtData('/api/me') } }
async function changePassword() { busy.value = true; message.value = ''; errorMessage.value = ''; const { error } = await authClient.changePassword({ ...form, revokeOtherSessions: true }); busy.value = false; if (error) errorMessage.value = error.message || 'Nu am putut actualiza parola.'; else { form.currentPassword = ''; form.newPassword = ''; message.value = 'Parola a fost actualizată.' } }
</script>
