<template>
  <div>
    <header class="dash-title"><div><span class="eyebrow">Comerț</span><h1>Comenzi</h1><p>Comenzile sunt vizibile numai membrilor acestui magazin.</p></div></header>
    <div v-if="errorMessage" class="error-message">{{ errorMessage }}</div>
    <section v-if="pending" class="card">Se încarcă comenzile…</section>
    <section v-else-if="!orders.length" class="card empty"><h3>Nicio comandă încă.</h3><p>După prima plată confirmată de Stripe, comanda apare aici.</p></section>
    <div v-else class="split">
      <section class="table-wrap"><table><thead><tr><th>Comandă</th><th>Cumpărător</th><th>Total</th><th>Stare</th></tr></thead><tbody><tr v-for="order in orders" :key="order.id" style="cursor:pointer" @click="select(order.id)"><td><strong>{{ shortId(order.id) }}</strong><br><span class="muted">{{ date(order.createdAt) }}</span></td><td>{{ order.buyerName }}<br><span class="muted">{{ order.buyerEmail }}</span></td><td>{{ money(order.total, order.currency) }}</td><td><span class="status" :class="statusClass(order.status)">{{ label(order.status) }}</span></td></tr></tbody></table></section>
      <section v-if="selected" class="card">
        <div v-if="detailPending" class="muted">Se încarcă detaliile…</div>
        <template v-else-if="detail">
          <div style="display:flex;justify-content:space-between;align-items:center"><h2 style="margin:0">{{ shortId(detail.order.id) }}</h2><span class="status" :class="statusClass(detail.order.status)">{{ label(detail.order.status) }}</span></div>
          <p>{{ detail.order.buyerName }} · {{ detail.order.buyerEmail }}</p>
          <p v-if="detail.order.shippingAddress">{{ detail.order.shippingAddress.line1 }}<br>{{ detail.order.shippingAddress.city }}, {{ detail.order.shippingAddress.postalCode }}</p><p v-else>Ridicare din magazin</p>
          <div class="hr"></div><div v-for="item in detail.items" :key="item.id" class="cart-row"><span>{{ item.productTitle }} × {{ item.quantity }}</span><strong>{{ money(item.unitPrice * item.quantity, detail.order.currency) }}</strong></div>
          <div class="cart-row"><span>Produse</span><strong>{{ money(detail.order.subtotal, detail.order.currency) }}</strong></div><div class="cart-row"><span>Livrare</span><strong>{{ money(detail.order.shippingFee, detail.order.currency) }}</strong></div><div class="cart-row"><span>Total</span><strong>{{ money(detail.order.total, detail.order.currency) }}</strong></div>
          <div v-if="nextStatus(detail.order.status)" class="toolbar" style="margin-top:16px"><button class="button" @click="advance(detail.order)">{{ nextLabel(detail.order.status) }}</button></div>
        </template>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: 'dashboard', middleware: 'dashboard-auth' })
type Order = { id: string; createdAt: string; buyerEmail: string; buyerName: string; total: number; subtotal: number; shippingFee: number; currency: string; status: string; shippingAddress: { line1: string; city: string; postalCode: string } | null }
const { data, pending, refresh } = await useFetch<{ orders: Order[] }>('/api/store/orders')
const orders = computed(() => data.value?.orders ?? [])
const selected = ref(''); const detail = ref<{ order: Order; items: { id: string; productTitle: string; unitPrice: number; quantity: number }[] } | null>(null); const detailPending = ref(false); const errorMessage = ref('')
const money = (bani: number, currency: string) => new Intl.NumberFormat('ro-RO', { style: 'currency', currency }).format(bani / 100)
const date = (value: string) => new Intl.DateTimeFormat('ro-RO', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
const shortId = (id: string) => id.slice(0, 8).toUpperCase()
function label(status: string) { return ({ pending_payment: 'În așteptarea plății', paid: 'Plătită', processing: 'În procesare', shipped: 'Expediată', complete: 'Finalizată', cancelled: 'Anulată', refunded: 'Rambursată', partially_refunded: 'Rambursată parțial' } as Record<string, string>)[status] ?? status }
function statusClass(status: string) { return ['paid', 'processing', 'shipped', 'complete'].includes(status) ? 'green' : status === 'pending_payment' ? 'orange' : '' }
function nextStatus(status: string) { return ({ paid: 'processing', processing: 'shipped', shipped: 'complete' } as Record<string, string>)[status] }
function nextLabel(status: string) { return ({ paid: 'Marchează în procesare', processing: 'Marchează expediată', shipped: 'Finalizează comanda' } as Record<string, string>)[status] }
async function select(id: string) { selected.value = id; detailPending.value = true; errorMessage.value = ''; try { detail.value = await $fetch(`/api/store/orders/${id}`) } catch { errorMessage.value = 'Nu am putut încărca detaliile comenzii.' } finally { detailPending.value = false } }
async function advance(order: Order) { const status = nextStatus(order.status); if (!status) return; errorMessage.value = ''; try { await $fetch(`/api/store/orders/${order.id}`, { method: 'PATCH', body: { status } }); await refresh(); await select(order.id) } catch (error: any) { errorMessage.value = error?.data?.statusMessage ?? 'Nu am putut actualiza comanda.' } }
useSeoMeta({ title: 'Comenzi — ReelSalesLetter' })
</script>
