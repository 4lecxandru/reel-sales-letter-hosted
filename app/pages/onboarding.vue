<template>
  <main class="form-shell"><form class="form-card" @submit.prevent="createStore">
    <span class="eyebrow">Configurarea magazinului</span><h1>Începe cu un nume.</h1><p>Țara și moneda pilotului sunt configurate pentru România și RON.</p>
    <div v-if="errorMessage" class="error-message">{{ errorMessage }}</div><div v-if="available === true" class="notice">Adresa este disponibilă.</div><div v-if="available === false" class="error-message">Adresa nu este disponibilă.</div>
    <div class="field"><label for="name">Numele magazinului</label><input id="name" v-model="name" required minlength="2" maxlength="120" @input="available = null"></div>
    <div class="field"><label for="slug">Adresă publică</label><div class="inline-form"><input id="slug" v-model="slug" required pattern="[a-z0-9][a-z0-9-]{0,61}[a-z0-9]" maxlength="63" @input="available = null"><button class="button secondary" type="button" @click="checkSlug">Verifică</button></div><span class="form-hint">/ {{ slug || 'numele-magazinului' }}</span></div>
    <div class="field"><label for="country">Țară</label><select id="country" disabled><option>România</option></select></div>
    <div class="field"><label for="currency">Monedă</label><select id="currency" disabled><option>RON</option></select></div>
    <button class="button" :disabled="busy || available !== true">{{ busy ? 'Se creează…' : 'Creează magazinul' }}</button>
  </form></main>
</template>

<script setup lang="ts">
definePageMeta({ middleware: 'dashboard-auth' })
const name = ref(''); const slug = ref(''); const available = ref<boolean | null>(null); const busy = ref(false); const errorMessage = ref('')
watch(name, (value) => { if (!slug.value || slug.value === slugify(slug.value)) slug.value = slugify(value) })
function slugify(value: string) { return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 63).replace(/-$/, '') }
async function checkSlug() {
  const value = slugify(slug.value); slug.value = value; available.value = false
  if (value.length < 2) return
  const result = await $fetch<{ available: boolean }>('/api/stores/slug-available', { query: { slug: value } })
  available.value = result.available
}
async function createStore() {
  busy.value = true; errorMessage.value = ''
  try { await $fetch('/api/stores', { method: 'POST', body: { name: name.value.trim(), slug: slug.value, country: 'RO', currency: 'RON' } }); await navigateTo('/dashboard') }
  catch (error: any) { errorMessage.value = error?.data?.statusMessage ?? 'Nu am putut crea magazinul.' }
  finally { busy.value = false }
}
</script>
