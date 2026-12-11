<template>
  <div class="container">
    <header class="topbar">
      <NuxtLink class="brand" to="/platform-admin"><span class="brand-mark">↗</span><span>ReelSalesLetter</span></NuxtLink>
      <span class="admin-label">Administrare platformă</span>
      <NuxtLink class="text-link" to="/dashboard">Înapoi la magazin</NuxtLink>
    </header>
    <main class="section"><slot /></main>
  </div>
</template>
