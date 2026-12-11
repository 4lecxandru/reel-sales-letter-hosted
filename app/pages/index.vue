<template>
  <main>
    <section class="hero">
      <div>
        <span class="eyebrow">{{ marketing.eyebrow }}</span>
        <h1>{{ marketing.headline.split('reel.')[0] }}<span>reel.</span></h1>
        <p class="hero-copy">{{ marketing.description }}</p>
        <div class="hero-actions"><NuxtLink class="button" to="/signup">Creează-ți magazinul <span>↗</span></NuxtLink><a class="button secondary" href="#how">Vezi cum funcționează</a></div>
        <p class="form-hint">Un cont. Un magazin. Un traseu clar de la clip la comandă.</p>
      </div>
      <div class="hero-visual" aria-label="Previzualizare ilustrativă a unui magazin video">
        <div class="float-card metric"><span>Reels urmărite</span><b>În timp real</b></div>
        <div class="phone"><div class="reel-art"><div class="product-orb"></div><div class="reel-caption"><small>Atelier local · produs nou</small><strong>Făcut să rămână.</strong><small>Vezi povestea și detaliile produsului.</small><div class="reel-cta">Descoperă produsul&nbsp; ↗</div></div></div></div>
        <div class="float-card product"><span>Pagina ta publică</span><b>Video + produs</b></div>
      </div>
    </section>

    <section id="how" class="section">
      <div class="section-head"><div><span class="eyebrow">De la idee la comandă</span><h2>Totul în trei pași.</h2></div><p>Uneltele esențiale pentru un magazin găzduit, fără configurări de platforme diferite.</p></div>
      <div class="grid3"><article v-for="step in marketing.steps" :key="step.number" class="card"><span class="step-number">{{ step.number }}</span><h3>{{ step.title }}</h3><p>{{ step.text }}</p></article></div>
    </section>

    <section class="section">
      <div class="section-head"><div><span class="eyebrow">Format vertical</span><h2>Produsele se văd în acțiune.</h2></div><p>Fiecare clip poate duce direct la produs. Exemplele de mai jos sunt doar previzualizări de design.</p></div>
      <div class="demo-reels"><article v-for="item in marketing.examples" :key="item.title" class="demo-tile"><div><strong>{{ item.title }}</strong><small>{{ item.category }} · exemplu de prezentare</small></div></article></div>
    </section>

    <section id="pricing" class="section">
      <div class="section-head"><div><span class="eyebrow">Planuri simple</span><h2>Alegi ce ți se potrivește.</h2></div><p>Abonamentul platformei este separat de plățile cumpărătorilor către magazine.</p></div>
      <div v-if="plansPending" class="grid3"><div v-for="n in 2" :key="n" class="card"><p>Se încarcă planurile…</p></div></div>
      <div v-else class="grid3"><article v-for="plan in plans" :key="plan.slug" class="card price-card"><span class="pill">{{ plan.slug === 'free' ? 'Începe gratuit' : 'Pentru creștere' }}</span><h3>{{ plan.name }}</h3><p>{{ plan.description }}</p><div class="price">{{ money(plan.monthlyPrice, plan.currency) }}</div><span class="muted">pe lună · {{ plan.maxProducts }} produse · {{ plan.maxReels }} reels</span><NuxtLink v-if="plan.slug === 'free' || plan.checkoutAvailable" class="button" to="/signup">{{ plan.slug === 'free' ? 'Creează cont' : 'Alege planul' }}</NuxtLink><span v-else class="pill" style="margin-top:auto">Facturarea se configurează</span></article></div>
    </section>

    <section class="section faq">
      <div class="section-head"><div><span class="eyebrow">Întrebări frecvente</span><h2>Clar de la început.</h2></div></div>
      <details v-for="item in marketing.faq" :key="item.question"><summary>{{ item.question }}</summary><p>{{ item.answer }}</p></details>
    </section>
    <footer class="footer"><span>© {{ new Date().getFullYear() }} ReelSalesLetter</span><span>Magazine găzduite · România · RON</span><NuxtLink to="/signup">Începe acum ↗</NuxtLink></footer>
  </main>
</template>

<script setup lang="ts">
import { marketing } from '../data/marketing'
const { data, pending: plansPending } = await useFetch('/api/plans')
const plans = computed(() => data.value?.plans ?? [])
const money = (bani: number, currency: string) => new Intl.NumberFormat('ro-RO', { style: 'currency', currency }).format(bani / 100)
useSeoMeta({ title: 'ReelSalesLetter — Magazin online cu video', description: marketing.description })
</script>
