<template>
  <div>
    <header class="dash-title"><div><span class="eyebrow">Configurare</span><h1>Magazin și plăți</h1><p>Profilul public, livrarea și onboardingul comerciantului.</p></div></header>
    <div v-if="message" class="notice">{{ message }}</div><div v-if="errorMessage" class="error-message">{{ errorMessage }}</div>
    <div v-if="pending" class="card">Se încarcă setările…</div>
    <div v-else-if="data" class="settings-grid">
      <section class="form-card">
        <h2>Profilul magazinului</h2>
        <form @submit.prevent="saveSettings">
          <div class="field"><label for="store-name">Nume</label><input id="store-name" v-model="form.name" required minlength="2" maxlength="120"></div>
          <div class="field"><label for="description">Descriere publică</label><textarea id="description" v-model="form.description" maxlength="2000"></textarea></div>
          <div class="field"><label for="shipping">Livrare</label><select id="shipping" v-model="form.shippingMode"><option value="fixed">Livrare cu tarif fix</option><option value="pickup">Ridicare</option><option value="both">Livrare sau ridicare</option></select></div>
          <div v-if="form.shippingMode !== 'pickup'" class="field"><label for="fee">Tarif fix (RON)</label><input id="fee" v-model="form.shippingLei" type="number" min="0" step="0.01"></div>
          <div class="field"><label for="color">Culoare accent</label><input id="color" v-model="form.accentColor" type="color"></div>
          <button class="button" :disabled="saving">Salvează setările</button>
        </form>
        <div class="hr"></div><div class="field"><label for="logo">Logo · JPG, PNG, WebP · max. 5 MB</label><input id="logo" type="file" accept="image/jpeg,image/png,image/webp" @change="onLogo"></div><button class="button secondary" :disabled="saving || !logoFile" @click="uploadLogo">Încarcă logo</button>
      </section>
      <section class="form-card">
        <h2>Plăți de la cumpărători</h2>
        <p>Acest cont Stripe Connect primește plățile cumpărătorilor. Abonamentul ReelSalesLetter are un flux separat în pagina de facturare.</p>
        <div v-if="paymentPending" class="notice">Se verifică starea contului Stripe…</div>
        <template v-else-if="payments">
          <div class="cart-row"><span>Conectat</span><span class="status" :class="payments.connected ? 'green' : 'orange'">{{ payments.connected ? 'Da' : 'Nu' }}</span></div>
          <div class="cart-row"><span>Poate accepta plăți</span><span>{{ payments.chargesEnabled ? 'Da' : 'Nu' }}</span></div>
          <div class="cart-row"><span>Poate primi transferuri</span><span>{{ payments.payoutsEnabled ? 'Da' : 'Nu' }}</span></div>
          <p v-if="payments.requirementsDue?.length" class="form-hint">Mai sunt necesare: {{ payments.requirementsDue.join(', ') }}</p>
          <button class="button orange" :disabled="connecting" @click="connectPayments">{{ connecting ? 'Se deschide Stripe…' : payments.connected ? 'Continuă verificarea contului' : 'Conectează Stripe' }}</button>
        </template>
        <div class="hr"></div><h3>Adresă publică</h3><p><NuxtLink class="text-link" :to="`/${data.store.slug}`" target="_blank">{{ useRequestURL().origin }}/{{ data.store.slug }} ↗</NuxtLink></p>
        <span class="pill">{{ data.store.country }} · {{ data.store.currency }}</span>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: 'dashboard', middleware: 'dashboard-auth' })
type PaymentState = { connected: boolean; chargesEnabled: boolean; payoutsEnabled: boolean; requirementsDue?: string[] }
const [{ data, pending }, { data: payments, pending: paymentPending, refresh: refreshPayments }] = await Promise.all([
  useFetch<any>('/api/store'), useFetch<PaymentState>('/api/store/payments'),
])
const form = reactive({ name: '', description: '', shippingMode: 'fixed', shippingLei: '25.00', accentColor: '#cf3b6b' })
watch(data, (value) => { if (!value) return; Object.assign(form, { name: value.store.name, description: value.store.description, shippingMode: value.settings?.shippingMode ?? 'fixed', shippingLei: ((value.settings?.shippingFee ?? 2500) / 100).toFixed(2), accentColor: value.settings?.accentColor ?? '#cf3b6b' }) }, { immediate: true })
const message = ref(''); const errorMessage = ref(''); const saving = ref(false); const connecting = ref(false); const logoFile = ref<File | null>(null)
async function saveSettings() { saving.value = true; errorMessage.value = ''; message.value = ''; try { await $fetch('/api/store/settings', { method: 'PATCH', body: { name: form.name, description: form.description, shippingMode: form.shippingMode, shippingFee: Math.round(Number(form.shippingLei || 0) * 100), accentColor: form.accentColor } }); message.value = 'Setările au fost salvate.' } catch (error: any) { errorMessage.value = error?.data?.statusMessage ?? 'Nu am putut salva setările.' } finally { saving.value = false } }
function onLogo(event: Event) { logoFile.value = (event.target as HTMLInputElement).files?.[0] ?? null }
async function uploadLogo() { if (!logoFile.value) return; saving.value = true; errorMessage.value = ''; try { const file = logoFile.value; const signed = await $fetch<{ url: string; fields: Record<string, string>; objectKey: string }>('/api/store/settings/logo-upload-url', { method: 'POST', body: { contentType: file.type, size: file.size } }); const body = new FormData(); for (const [key, value] of Object.entries(signed.fields)) body.append(key, value); body.append('file', file); const response = await fetch(signed.url, { method: 'POST', body }); if (!response.ok) throw new Error('Încărcarea directă a eșuat. Verifică setarea CORS a storage-ului.'); await $fetch('/api/store/settings/logo-complete', { method: 'POST', body: { objectKey: signed.objectKey } }); message.value = 'Logo-ul a fost actualizat.' } catch (error: any) { errorMessage.value = error?.data?.statusMessage ?? error?.message ?? 'Nu am putut încărca logo-ul.' } finally { saving.value = false } }
async function connectPayments() { connecting.value = true; errorMessage.value = ''; try { const result = await $fetch<{ url: string }>('/api/store/payments/onboard', { method: 'POST', body: {} }); window.location.assign(result.url) } catch (error: any) { errorMessage.value = error?.data?.statusMessage ?? 'Stripe Connect nu a putut porni onboardingul.'; connecting.value = false; await refreshPayments() } }
useSeoMeta({ title: 'Setări magazin — ReelSalesLetter' })
</script>
