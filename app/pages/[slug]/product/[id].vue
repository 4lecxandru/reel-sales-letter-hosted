<template>
  <main class="store-public">
    <header class="public-header"><NuxtLink class="text-link" :to="`/${slug}/products`">← Înapoi la catalog</NuxtLink><NuxtLink class="button" :to="`/${slug}/cart`">Coș</NuxtLink></header>
    <section v-if="pending" class="card empty">Se încarcă produsul…</section>
    <section v-else-if="!product" class="card empty"><h1>Produs indisponibil.</h1><NuxtLink class="button" :to="`/${slug}/products`">Înapoi la catalog</NuxtLink></section>
    <section v-else class="section split" style="align-items:start"><img v-if="product.imageUrl" :src="product.imageUrl" :alt="product.title" style="width:100%;border-radius:20px;max-height:620px;object-fit:cover"><div v-else class="feed-video" style="aspect-ratio:1/1;border-radius:20px"></div><div><span class="eyebrow">{{ store?.name }}</span><h1 style="font-size:42px;margin-top:12px">{{ product.title }}</h1><strong style="font:700 24px Manrope;color:var(--lime)">{{ money(product.price) }}</strong><p>{{ product.description }}</p><p>{{ product.stock > 0 ? `${product.stock} disponibile` : 'Momentan indisponibil' }}</p><button class="button" :disabled="product.stock < 1" @click="add">Adaugă în coș</button><p class="form-hint">Livrare și plată sunt confirmate în pasul următor.</p></div></section>
  </main>
</template>

<script setup lang="ts">
const route = useRoute(); const slug = String(route.params.slug); const id = String(route.params.id)
const { data, pending } = await useFetch<any>(() => `/api/public/stores/${slug}/products`)
const store = computed(() => data.value?.store); const product = computed(() => data.value?.products?.find((item: any) => item.id === id))
const money = (bani: number) => new Intl.NumberFormat('ro-RO', { style: 'currency', currency: store.value?.currency ?? 'RON' }).format(bani / 100)
async function add() { try { await $fetch(`/api/public/stores/${slug}/cart`, { method: 'POST', body: { productId: id, quantity: 1 } }); await navigateTo(`/${slug}/cart`) } catch (error: any) { alert(error?.data?.statusMessage ?? 'Produs indisponibil') } }
useSeoMeta({ title: () => `${product.value?.title ?? 'Produs'} — ${store.value?.name ?? 'Magazin'}` })
</script>
