<template>
  <div class="dash-shell">
    <aside class="sidebar">
      <NuxtLink class="brand" to="/dashboard"><span class="brand-mark">↗</span><span>ReelSalesLetter</span></NuxtLink>
      <nav class="sidebar-nav">
        <NuxtLink to="/dashboard">Prezentare</NuxtLink>
        <NuxtLink to="/dashboard/products">Produse</NuxtLink>
        <NuxtLink to="/dashboard/reels">Reels</NuxtLink>
        <NuxtLink to="/dashboard/orders">Comenzi</NuxtLink>
        <NuxtLink to="/dashboard/settings">Magazin și plăți</NuxtLink>
        <NuxtLink to="/dashboard/billing">Abonament</NuxtLink>
        <NuxtLink to="/dashboard/account">Profil și securitate</NuxtLink>
      </nav>
      <div class="sidebar-bottom">
        <NuxtLink class="button secondary" to="/platform-admin">Administrator</NuxtLink>
        <button class="button secondary" @click="signOut">Ieșire</button>
      </div>
    </aside>
    <div class="dash-main">
      <header class="dash-top"><span class="muted">Spațiul comerciantului</span><span class="pill">Găzduit de noi</span></header>
      <main class="dash-content"><slot /></main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { authClient } from '../lib/auth-client'
async function signOut() { await authClient.signOut(); await navigateTo('/login') }
</script>
