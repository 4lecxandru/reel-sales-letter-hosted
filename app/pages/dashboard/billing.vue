<template>
  <div>
    <header class="dash-title"><div><span class="eyebrow">SaaS</span><h1>Plan și facturare</h1><p>Abonamentul comerciantului pentru platforma ReelSalesLetter.</p></div></header>
    <div class="notice">Plata abonamentului către ReelSalesLetter este separată de plățile cumpărătorilor către magazinul tău.</div>
    <div v-if="route.query.checkout === 'success'" class="notice">Checkout-ul abonamentului a fost trimis. Planul se activează după webhookul Stripe.</div>
    <div v-if="route.query.checkout === 'cancelled'" class="error-message">Checkout-ul a fost anulat.</div>
    <div v-if="errorMessage" class="error-message">{{ errorMessage }}</div>
    <section v-if="pending" class="card">Se încarcă planul…</section>
    <template v-else>
      <section class="card" style="margin-bottom:18px"><span class="eyebrow">Plan curent</span><h2 style="margin:12px 0 4px">{{ storeData?.subscription?.name ?? 'Gratuit' }}</h2><p>Stare: {{ storeData?.subscription?.status ?? 'free' }}<span v-if="storeData?.subscription?.currentPeriodEnd"> · reînnoire până la {{ new Date(storeData.subscription.currentPeriodEnd).toLocaleDateString('ro-RO') }}</span></p><button v-if="storeData?.subscription?.status === 'active'" class="button secondary" @click="openPortal">Gestionează sau anulează abonamentul</button></section>
      <section class="grid3"><article v-for="plan in plans" :key="plan.slug" class="card price-card"><span class="pill">{{ plan.slug === 'free' ? 'Plan gratuit' : 'Abonament SaaS' }}</span><h3>{{ plan.name }}</h3><p>{{ plan.description }}</p><div class="price">{{ money(plan.monthlyPrice, plan.currency) }}</div><span class="muted">pe lună · {{ plan.maxProducts }} produse · {{ plan.maxReels }} reels</span><button class="button" :disabled="busy === plan.slug || plan.slug === 'free' || !plan.checkoutAvailable || (plan.slug === currentPlanSlug && storeData?.subscription?.status === 'active')" @click="subscribe(plan.slug)">{{ plan.slug === 'free' ? 'Plan de început' : busy === plan.slug ? 'Se deschide Stripe…' : !plan.checkoutAvailable ? 'Facturarea se configurează' : plan.slug === currentPlanSlug ? 'Plan curent' : 'Alege planul' }}</button></article></section>
    </template>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: 'dashboard', middleware: 'dashboard-auth' })
const route = useRoute(); const [{ data: storeData, pending }, { data: planData }] = await Promise.all([useFetch<any>('/api/store'), useFetch<any>('/api/plans')])
const plans = computed(() => planData.value?.plans ?? [])
const currentPlanSlug = computed(() => plans.value.find((plan: any) => plan.name === storeData.value?.subscription?.name)?.slug ?? 'free')
const busy = ref(''); const errorMessage = ref('')
const money = (bani: number, currency: string) => new Intl.NumberFormat('ro-RO', { style: 'currency', currency }).format(bani / 100)
async function subscribe(planSlug: string) { busy.value = planSlug; errorMessage.value = ''; try { const result = await $fetch<{ url: string }>('/api/billing/checkout', { method: 'POST', body: { planSlug } }); if (!result.url) throw new Error('Stripe nu a returnat un checkout.'); window.location.assign(result.url) } catch (error: any) { errorMessage.value = error?.data?.statusMessage ?? 'Nu am putut porni checkout-ul abonamentului.'; busy.value = '' } }
async function openPortal() { errorMessage.value = ''; try { const result = await $fetch<{ url: string }>('/api/billing/portal', { method: 'POST', body: {} }); window.location.assign(result.url) } catch (error: any) { errorMessage.value = error?.data?.statusMessage ?? 'Portalul de facturare nu este disponibil.' } }
useSeoMeta({ title: 'Plan și facturare — ReelSalesLetter' })
</script>
