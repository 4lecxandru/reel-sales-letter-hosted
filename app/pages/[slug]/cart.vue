<template>
  <main class="store-public">
    <header class="public-header"><NuxtLink class="text-link" :to="`/${slug}`">← {{ shop?.store?.name ?? 'Înapoi la magazin' }}</NuxtLink></header>
    <section class="section" style="max-width:760px;margin:auto;padding-top:30px"><span class="eyebrow">Checkout vizitator</span><h1 style="font-size:42px">Coșul tău.</h1><div v-if="route.query.payment === 'cancelled'" class="error-message">Plata a fost anulată. Poți continua când ești gata.</div><div v-if="errorMessage" class="error-message">{{ errorMessage }}</div>
      <div v-if="pending" class="card">Se încarcă coșul…</div><div v-else-if="!cart?.items?.length" class="card empty"><h2>Coșul este gol.</h2><NuxtLink class="button" :to="`/${slug}/products`">Răsfoiește catalogul</NuxtLink></div>
      <template v-else>
        <div class="card"><div v-for="item in cart.items" :key="item.productId" class="cart-row"><div><strong>{{ item.title }}</strong><div class="form-hint">{{ money(item.price) }} × {{ item.quantity }}</div></div><div class="toolbar"><strong>{{ money(item.price * item.quantity) }}</strong><button class="button secondary" @click="remove(item.productId)">Șterge</button></div></div><div class="cart-row"><span>Produse</span><strong>{{ money(cart.subtotal) }}</strong></div></div>
        <section class="form-card" style="margin-top:16px"><h2>Date de contact și livrare</h2><form @submit.prevent="checkout">
          <div class="field"><label for="buyer-name">Nume</label><input id="buyer-name" v-model="form.buyerName" required minlength="2" maxlength="160" autocomplete="name"></div><div class="field"><label for="email">Email pentru confirmare</label><input id="email" v-model="form.buyerEmail" type="email" required maxlength="320" autocomplete="email"></div>
          <div v-if="shop?.settings?.shippingMode === 'both'" class="field"><label for="delivery">Livrare</label><select id="delivery" v-model="form.deliveryMethod"><option value="shipping">Livrare</option><option value="pickup">Ridicare</option></select></div>
          <div v-if="form.deliveryMethod === 'shipping'"><div class="field"><label for="address">Adresă</label><input id="address" v-model="address.line1" required maxlength="200" autocomplete="address-line1"></div><div class="field"><label for="address2">Detalii adresă (opțional)</label><input id="address2" v-model="address.line2" maxlength="200" autocomplete="address-line2"></div><div class="settings-grid"><div class="field"><label for="city">Localitate</label><input id="city" v-model="address.city" required maxlength="120" autocomplete="address-level2"></div><div class="field"><label for="postal">Cod poștal</label><input id="postal" v-model="address.postalCode" required maxlength="20" autocomplete="postal-code"></div></div></div>
          <div class="cart-row"><span>{{ form.deliveryMethod === 'shipping' ? 'Livrare' : 'Ridicare' }}</span><strong>{{ form.deliveryMethod === 'shipping' ? money(shop?.settings?.shippingFee ?? 0) : money(0) }}</strong></div><div class="cart-row"><span>Total de plătit</span><strong>{{ money(cart.subtotal + (form.deliveryMethod === 'shipping' ? shop?.settings?.shippingFee ?? 0 : 0)) }}</strong></div>
          <p v-if="!shop?.checkoutAvailable" class="error-message">Magazinul nu a activat încă plățile online.</p><button class="button" :disabled="busy || !shop?.checkoutAvailable">{{ busy ? 'Se deschide checkout-ul…' : 'Continuă la plata securizată' }}</button><p class="form-hint">Plata este procesată de Stripe pentru contul comerciantului. Datele cardului nu trec prin ReelSalesLetter.</p>
        </form></section>
      </template>
    </section>
  </main>
</template>

<script setup lang="ts">
const route = useRoute(); const slug = String(route.params.slug)
const [{ data: cart, pending, refresh }, { data: shop }] = await Promise.all([
  useFetch<any>(() => `/api/public/stores/${slug}/cart`), useFetch<any>(() => `/api/public/stores/${slug}`),
])
const form = reactive({ buyerName: '', buyerEmail: '', deliveryMethod: 'shipping' })
watch(shop, (value) => { if (value?.settings?.shippingMode === 'pickup') form.deliveryMethod = 'pickup' }, { immediate: true })
const address = reactive({ line1: '', line2: '', city: '', postalCode: '' }); const busy = ref(false); const errorMessage = ref('')
const money = (bani: number) => new Intl.NumberFormat('ro-RO', { style: 'currency', currency: shop.value?.store?.currency ?? 'RON' }).format(bani / 100)
async function remove(productId: string) { errorMessage.value = ''; try { await $fetch(`/api/public/stores/${slug}/cart-item?productId=${productId}`, { method: 'DELETE', body: {} }); await refresh() } catch { errorMessage.value = 'Nu am putut actualiza coșul.' } }
async function checkout() { busy.value = true; errorMessage.value = ''; try { const result = await $fetch<{ url: string }>(`/api/public/stores/${slug}/checkout`, { method: 'POST', body: { buyerName: form.buyerName, buyerEmail: form.buyerEmail, deliveryMethod: form.deliveryMethod, address: form.deliveryMethod === 'shipping' ? { ...address, country: 'RO' } : null } }); window.location.assign(result.url) } catch (error: any) { errorMessage.value = error?.data?.statusMessage ?? 'Nu am putut deschide plata.'; busy.value = false; await refresh() } }
useSeoMeta({ title: () => `Coș — ${shop.value?.store?.name ?? 'Magazin'}` })
</script>
