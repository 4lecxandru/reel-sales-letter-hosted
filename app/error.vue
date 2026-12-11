<template>
  <main class="form-shell"><section class="form-card"><span class="eyebrow">ReelSalesLetter</span><h1>{{ error?.statusCode === 404 ? 'Pagina nu a fost găsită.' : 'A apărut o problemă.' }}</h1><p>{{ error?.statusMessage || 'Reîncearcă sau întoarce-te la pagina principală.' }}</p><div class="toolbar"><button class="button" @click="handleError">Încearcă din nou</button><NuxtLink class="button secondary" to="/">Pagina principală</NuxtLink></div></section></main>
</template>

<script setup lang="ts">
defineProps<{ error: { statusCode?: number; statusMessage?: string } }>()
function handleError() { clearError({ redirect: '/' }) }
</script>
