<template>
  <div>
    <div v-if="pending" class="card">Se încarcă dashboardul…</div>
    <div v-else-if="error" class="error-message">Nu am putut încărca datele magazinului. Reîncarcă pagina.</div>
    <template v-else-if="data">
      <header class="dash-title"><div><span class="eyebrow">Bun venit</span><h1>{{ data.store.name }}</h1><p>Rezultatele ultimelor 30 de zile și pașii următori.</p></div><NuxtLink class="button secondary" :to="`/${data.store.slug}`" target="_blank">Vezi magazinul ↗</NuxtLink></header>
      <section class="metric-grid">
        <article class="metric-card"><span>Vizualizări reels · 30 zile</span><strong>{{ data.metrics.views30d }}</strong></article>
        <article class="metric-card"><span>Clickuri pe produs · 30 zile</span><strong>{{ data.metrics.clicks30d }}</strong></article>
        <article class="metric-card"><span>Comenzi înregistrate</span><strong>{{ data.metrics.orders }}</strong></article>
        <article class="metric-card"><span>Venituri confirmate</span><strong>{{ money(data.metrics.revenueBani, data.store.currency) }}</strong></article>
      </section>
      <section class="section" style="padding-bottom:0">
        <div class="section-head"><div><span class="eyebrow">Continuă configurarea</span><h2>Magazinul tău, pas cu pas.</h2></div></div>
        <div class="grid3">
          <NuxtLink class="card" to="/dashboard/products"><span class="step-number">{{ data.metrics.activeProducts }} produse</span><h3>Adaugă produsele</h3><p>Definește prețul, imaginile și stocul disponibil.</p></NuxtLink>
          <NuxtLink class="card" to="/dashboard/reels"><span class="step-number">{{ data.metrics.publishedReels }} reels publicate</span><h3>Publică un clip</h3><p>Încarcă un MP4, alege produsul și publică-l în feed.</p></NuxtLink>
          <NuxtLink class="card" to="/dashboard/settings"><span class="step-number">{{ data.subscription?.status === 'active' ? 'Activ' : 'Pas necesar' }}</span><h3>Conectează plățile</h3><p>Activează onboardingul comerciantului pentru checkout.</p></NuxtLink>
        </div>
      </section>
      <section class="card" style="margin-top:20px;display:flex;justify-content:space-between;align-items:center;gap:18px;flex-wrap:wrap"><div><span class="eyebrow">Plan {{ data.subscription?.name ?? 'Gratuit' }}</span><p style="margin:8px 0 0">{{ data.metrics.activeProducts }} produse active · {{ data.metrics.publishedReels }} reels publicate</p></div><NuxtLink class="button secondary" to="/dashboard/billing">Plan și facturare</NuxtLink></section>
    </template>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: 'dashboard', middleware: 'dashboard-auth' })
const { data, pending, error } = await useFetch<any>('/api/store')
const money = (bani: number, currency: string) => new Intl.NumberFormat('ro-RO', { style: 'currency', currency }).format(bani / 100)
useSeoMeta({ title: 'Dashboard — ReelSalesLetter' })
</script>
