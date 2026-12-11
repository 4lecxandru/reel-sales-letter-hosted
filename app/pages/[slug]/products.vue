<template>
  <main class="store-public">
    <header class="public-header"><div class="public-store-title"><NuxtLink class="text-link" :to="`/${slug}`">← {{ store?.name ?? 'Magazin' }}</NuxtLink></div><NuxtLink class="button" :to="`/${slug}/cart`">Coș</NuxtLink></header>
    <section class="section" style="padding-top:26px"><div class="section-head"><div><span class="eyebrow">Catalog</span><h1 style="font-size:42px">Produse</h1></div><div class="field search"><label for="search">Caută în catalog</label><input id="search" v-model="search" type="search" maxlength="80" placeholder="Numele produsului"></div></div>
      <div v-if="pending" class="card">Se caută produse…</div><div v-else-if="!products.length" class="card empty"><h3>Nu am găsit produse disponibile.</h3><p>Schimbă căutarea sau revino mai târziu.</p></div><div v-else class="catalog-grid"><article v-for="product in products" :key="product.id" class="product-card"><NuxtLink :to="`/${slug}/product/${product.id}`"><img v-if="product.imageUrl" :src="product.imageUrl" :alt="product.title"><div v-else class="feed-video"></div></NuxtLink><div class="product-body"><NuxtLink :to="`/${slug}/product/${product.id}`"><h3>{{ product.title }}</h3></NuxtLink><strong>{{ money(product.price, data?.store.currency ?? 'RON') }}</strong><p>{{ product.stock ? `${product.stock} în stoc` : 'Stoc epuizat' }}</p><button class="button" :disabled="!product.stock" @click="add(product)">Adaugă în coș</button></div></article></div>
    </section>
  </main>
</template>

<script setup lang="ts">
import { z } from 'zod'
const route = useRoute(); const slug = String(route.params.slug); const search = ref('')
const query = computed(() => ({ ...(search.value.trim() ? { q: search.value.trim() } : {}) }))
const { data, pending } = await useFetch<any>(() => `/api/public/stores/${slug}/products`, { query })
const products = computed(() => data.value?.products ?? []); const store = computed(() => data.value?.store)
const money = (bani: number, currency: string) => new Intl.NumberFormat('ro-RO', { style: 'currency', currency }).format(bani / 100)
async function add(product: any) { try { await $fetch(`/api/public/stores/${slug}/cart`, { method: 'POST', body: { productId: product.id, quantity: 1 } }); await navigateTo(`/${slug}/cart`) } catch { await refreshNuxtData() } }
useSeoMeta({ title: () => `Catalog — ${store.value?.name ?? 'Magazin'}` })
</script>
