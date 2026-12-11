<template>
  <div>
    <header class="dash-title"><div><span class="eyebrow">Catalog</span><h1>Produse</h1><p>Prețurile sunt introduse în RON, cu două zecimale.</p></div><button class="button" @click="startNew">Produs nou +</button></header>
    <div v-if="errorMessage" class="error-message">{{ errorMessage }}</div><div v-if="successMessage" class="notice">{{ successMessage }}</div>
    <section v-if="showForm" class="form-card" style="margin-bottom:20px">
      <h2>{{ editing ? 'Editează produsul' : 'Adaugă produs' }}</h2>
      <form @submit.prevent="saveProduct">
        <div class="settings-grid"><div class="field"><label for="title">Nume produs</label><input id="title" v-model="form.title" required minlength="2" maxlength="160"></div><div class="field"><label for="price">Preț (RON)</label><input id="price" v-model="form.priceLei" type="number" min="0.01" step="0.01" required></div></div>
        <div class="field"><label for="description">Descriere</label><textarea id="description" v-model="form.description" maxlength="4000"></textarea></div>
        <div class="settings-grid"><div class="field"><label for="stock">Stoc disponibil</label><input id="stock" v-model.number="form.stock" type="number" min="0" step="1" required></div><div class="field"><label for="image">Imagine produs (JPG, PNG, WebP · max. 5 MB)</label><input id="image" type="file" accept="image/jpeg,image/png,image/webp" @change="onImage"></div></div>
        <div class="toolbar"><button class="button" :disabled="busy">{{ busy ? 'Se salvează…' : editing ? 'Salvează modificările' : 'Creează produs' }}</button><button type="button" class="button secondary" @click="closeForm">Anulează</button></div>
      </form>
    </section>
    <section v-if="pending" class="card">Se încarcă produsele…</section>
    <section v-else-if="!products.length" class="card empty"><h3>Catalogul este gol.</h3><p>Adaugă primul produs și apoi leagă-l de un reel.</p><button class="button" @click="startNew">Adaugă produs</button></section>
    <section v-else class="catalog-grid">
      <article v-for="product in products" :key="product.id" class="product-card">
        <img v-if="product.media?.[0]?.url" :src="product.media[0].url" :alt="product.title"><div v-else class="feed-video"><span class="muted">Imagine neadăugată</span></div>
        <div class="product-body"><span class="status" :class="product.status === 'active' ? 'green' : ''">{{ product.status === 'active' ? 'Activ' : 'Arhivat' }}</span><h3>{{ product.title }}</h3><strong>{{ money(product.price, 'RON') }}</strong><p>Stoc: {{ product.stock }} · {{ product.media?.length ?? 0 }} imagini</p>
          <div class="toolbar"><button class="button secondary" @click="edit(product)">Editează</button><button v-if="product.status === 'active'" class="button secondary" @click="archive(product.id)">Arhivează</button><button v-else class="button secondary" @click="restore(product.id)">Reactivează</button></div>
        </div>
      </article>
    </section>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: 'dashboard', middleware: 'dashboard-auth' })
type Product = { id: string; title: string; description: string; price: number; stock: number; status: string; media?: { id: string; url: string }[] }
const { data, pending, refresh } = await useFetch<{ products: Product[] }>('/api/store/products')
const products = computed(() => data.value?.products ?? [])
const showForm = ref(false); const busy = ref(false); const editing = ref<string | null>(null); const imageFile = ref<File | null>(null)
const errorMessage = ref(''); const successMessage = ref('')
const form = reactive({ title: '', description: '', priceLei: '', stock: 0 })
const money = (bani: number, currency: string) => new Intl.NumberFormat('ro-RO', { style: 'currency', currency }).format(bani / 100)
function clearMessages() { errorMessage.value = ''; successMessage.value = '' }
function startNew() { clearMessages(); editing.value = null; imageFile.value = null; Object.assign(form, { title: '', description: '', priceLei: '', stock: 0 }); showForm.value = true }
function closeForm() { showForm.value = false; imageFile.value = null }
function edit(product: Product) { clearMessages(); editing.value = product.id; Object.assign(form, { title: product.title, description: product.description, priceLei: (product.price / 100).toFixed(2), stock: product.stock }); imageFile.value = null; showForm.value = true }
function onImage(event: Event) { imageFile.value = (event.target as HTMLInputElement).files?.[0] ?? null }
async function uploadImage(productId: string) {
  if (!imageFile.value) return
  const file = imageFile.value
  const signed = await $fetch<{ url: string; fields: Record<string, string>; objectKey: string }>(`/api/store/products/${productId}/media-upload-url`, { method: 'POST', body: { contentType: file.type, size: file.size } })
  const body = new FormData(); for (const [key, value] of Object.entries(signed.fields)) body.append(key, value); body.append('file', file)
  const response = await fetch(signed.url, { method: 'POST', body })
  if (!response.ok) throw new Error('Încărcarea imaginii a eșuat. Verifică setarea CORS a storage-ului.')
  await $fetch(`/api/store/products/${productId}/media-complete`, { method: 'POST', body: { objectKey: signed.objectKey } })
}
async function saveProduct() {
  clearMessages(); busy.value = true
  try {
    const payload = { title: form.title.trim(), description: form.description.trim(), price: Math.round(Number(form.priceLei) * 100), stock: Number(form.stock) }
    const result = editing.value
      ? await $fetch<{ product?: Product }>(`/api/store/products/${editing.value}`, { method: 'PATCH', body: payload })
      : await $fetch<{ product: Product }>('/api/store/products', { method: 'POST', body: payload })
    const productId = editing.value ?? result.product!.id
    await uploadImage(productId)
    await refresh(); successMessage.value = 'Produsul a fost salvat.'; closeForm()
  } catch (error: any) { errorMessage.value = error?.data?.statusMessage ?? error?.message ?? 'Nu am putut salva produsul.' }
  finally { busy.value = false }
}
async function archive(id: string) { clearMessages(); try { await $fetch(`/api/store/products/${id}`, { method: 'DELETE' }); await refresh() } catch (error: any) { errorMessage.value = error?.data?.statusMessage ?? 'Nu am putut arhiva produsul.' } }
async function restore(id: string) { clearMessages(); try { await $fetch(`/api/store/products/${id}`, { method: 'PATCH', body: { status: 'active' } }); await refresh() } catch (error: any) { errorMessage.value = error?.data?.statusMessage ?? 'Nu am putut reactiva produsul.' } }
useSeoMeta({ title: 'Produse — ReelSalesLetter' })
</script>
