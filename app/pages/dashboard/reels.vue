<template>
  <div>
    <header class="dash-title"><div><span class="eyebrow">Conținut video</span><h1>Reels</h1><p>Clip MP4 vertical, asociat cu un produs și publicat pe pagina magazinului.</p></div><button class="button" @click="newReel">Reel nou +</button></header>
    <div v-if="errorMessage" class="error-message">{{ errorMessage }}</div><div v-if="successMessage" class="notice">{{ successMessage }}</div>
    <section v-if="showForm" class="form-card" style="margin-bottom:20px">
      <h2>{{ editing ? 'Editează reel-ul' : 'Creează un draft' }}</h2>
      <form @submit.prevent="saveReel">
        <div class="settings-grid"><div class="field"><label for="title">Titlu</label><input id="title" v-model="form.title" required minlength="2" maxlength="160"></div><div class="field"><label for="cta">Text buton</label><input id="cta" v-model="form.ctaLabel" required minlength="2" maxlength="48"></div></div>
        <div class="field"><label for="description">Descriere</label><textarea id="description" v-model="form.description" maxlength="4000"></textarea></div>
        <div class="settings-grid"><div class="field"><label for="product">Produs asociat</label><select id="product" v-model="form.productId"><option value="">Alege un produs…</option><option v-for="product in activeProducts" :key="product.id" :value="product.id">{{ product.title }} — {{ money(product.price) }}</option></select></div><div class="field"><label for="video">Video MP4 · max. 250 MB</label><input id="video" type="file" accept="video/mp4,.mp4" @change="onVideo"></div></div>
        <div class="field"><label for="poster">Poster opțional · JPG, PNG, WebP · max. 5 MB</label><input id="poster" type="file" accept="image/jpeg,image/png,image/webp" @change="onPoster"></div>
        <div class="toolbar"><button class="button" :disabled="busy">{{ busy ? 'Se salvează…' : editing ? 'Salvează draftul' : 'Creează reel' }}</button><button type="button" class="button secondary" @click="closeForm">Anulează</button></div>
      </form>
    </section>
    <section v-if="pending" class="card">Se încarcă reels…</section>
    <section v-else-if="!reels.length" class="card empty"><h3>Nu ai reels încă.</h3><p>Încarcă primul MP4 și publică-l direct pe pagina magazinului.</p><button class="button" @click="newReel">Creează draft</button></section>
    <section v-else class="grid3">
      <article v-for="reel in reels" :key="reel.id" class="card">
        <div v-if="reel.videoUrl" class="video-preview"><video :src="reel.videoUrl" :poster="reel.posterUrl || undefined" controls playsinline preload="metadata"></video></div>
        <div v-else class="video-preview" style="display:grid;place-items:center"><span class="muted">Video neîncărcat</span></div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:14px"><h3 style="margin:0">{{ reel.title }}</h3><span class="status" :class="reel.status === 'published' ? 'green' : reel.status === 'draft' ? 'orange' : ''">{{ statusLabel(reel.status) }}</span></div>
        <p>{{ reel.description || 'Fără descriere' }}</p><p class="form-hint">{{ productName(reel.productId) || 'Niciun produs asociat' }}</p>
        <div class="toolbar"><button class="button secondary" @click="editReel(reel)">Editează</button><button v-if="reel.status !== 'published'" class="button" :disabled="!reel.videoUrl || !reel.productId" @click="publish(reel)">Publică</button><button v-else class="button secondary" @click="archive(reel)">Arhivează</button></div>
      </article>
    </section>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: 'dashboard', middleware: 'dashboard-auth' })
type Product = { id: string; title: string; price: number; status: string }
type Reel = { id: string; title: string; description: string; ctaLabel: string; status: string; productId: string | null; videoUrl: string | null; posterUrl: string | null }
const [{ data: reelData, pending, refresh }, { data: productData }] = await Promise.all([
  useFetch<{ reels: Reel[] }>('/api/store/reels'), useFetch<{ products: Product[] }>('/api/store/products'),
])
const reels = computed(() => reelData.value?.reels ?? [])
const activeProducts = computed(() => (productData.value?.products ?? []).filter((item) => item.status === 'active'))
const showForm = ref(false); const busy = ref(false); const editing = ref<string | null>(null); const videoFile = ref<File | null>(null); const posterFile = ref<File | null>(null)
const errorMessage = ref(''); const successMessage = ref('')
const form = reactive({ title: '', description: '', ctaLabel: 'Cumpără acum', productId: '' })
const money = (bani: number) => new Intl.NumberFormat('ro-RO', { style: 'currency', currency: 'RON' }).format(bani / 100)
function productName(id: string | null) { return activeProducts.value.find((product) => product.id === id)?.title }
function statusLabel(status: string) { return status === 'published' ? 'Publicat' : status === 'archived' ? 'Arhivat' : 'Draft' }
function clearMessages() { errorMessage.value = ''; successMessage.value = '' }
function newReel() { clearMessages(); editing.value = null; Object.assign(form, { title: '', description: '', ctaLabel: 'Cumpără acum', productId: '' }); videoFile.value = null; posterFile.value = null; showForm.value = true }
function closeForm() { showForm.value = false; videoFile.value = null; posterFile.value = null }
function editReel(reel: Reel) { clearMessages(); editing.value = reel.id; Object.assign(form, { title: reel.title, description: reel.description, ctaLabel: reel.ctaLabel, productId: reel.productId ?? '' }); videoFile.value = null; posterFile.value = null; showForm.value = true }
function onVideo(event: Event) { videoFile.value = (event.target as HTMLInputElement).files?.[0] ?? null }
function onPoster(event: Event) { posterFile.value = (event.target as HTMLInputElement).files?.[0] ?? null }
async function uploadMedia(reelId: string, kind: 'video' | 'poster', file: File | null) {
  if (!file) return
  if (kind === 'video' && file.type !== 'video/mp4') throw new Error('Alege un fișier video MP4.')
  const signed = await $fetch<{ url: string; fields: Record<string, string>; objectKey: string }>(`/api/store/reels/${reelId}/upload-url`, { method: 'POST', body: { kind, contentType: file.type, size: file.size } })
  const body = new FormData(); for (const [key, value] of Object.entries(signed.fields)) body.append(key, value); body.append('file', file)
  const response = await fetch(signed.url, { method: 'POST', body })
  if (!response.ok) throw new Error('Încărcarea directă a eșuat. Verifică setarea CORS a storage-ului.')
  await $fetch(`/api/store/reels/${reelId}/upload-complete`, { method: 'POST', body: { kind, objectKey: signed.objectKey } })
}
async function saveReel() {
  clearMessages(); busy.value = true
  try {
    const payload = { title: form.title.trim(), description: form.description.trim(), ctaLabel: form.ctaLabel.trim(), productId: form.productId || null }
    const result = editing.value
      ? await $fetch<{ reel?: Reel }>(`/api/store/reels/${editing.value}`, { method: 'PATCH', body: payload })
      : await $fetch<{ reel: Reel }>('/api/store/reels', { method: 'POST', body: payload })
    const id = editing.value ?? result.reel!.id
    await uploadMedia(id, 'video', videoFile.value)
    await uploadMedia(id, 'poster', posterFile.value)
    await refresh(); successMessage.value = 'Draftul a fost salvat.'; closeForm()
  } catch (error: any) { errorMessage.value = error?.data?.statusMessage ?? error?.message ?? 'Nu am putut salva reel-ul.' }
  finally { busy.value = false }
}
async function publish(reel: Reel) { clearMessages(); try { await $fetch(`/api/store/reels/${reel.id}`, { method: 'PATCH', body: { status: 'published' } }); await refresh(); successMessage.value = 'Reel-ul este public.' } catch (error: any) { errorMessage.value = error?.data?.statusMessage ?? 'Nu am putut publica reel-ul.' } }
async function archive(reel: Reel) { clearMessages(); try { await $fetch(`/api/store/reels/${reel.id}`, { method: 'PATCH', body: { status: 'archived' } }); await refresh() } catch (error: any) { errorMessage.value = error?.data?.statusMessage ?? 'Nu am putut arhiva reel-ul.' } }
useSeoMeta({ title: 'Reels — ReelSalesLetter' })
</script>
