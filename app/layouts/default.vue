<template>
  <div class="container">
    <header class="topbar">
      <NuxtLink class="brand" to="/"><span class="brand-mark">↗</span><span>ReelSalesLetter</span></NuxtLink>
      <nav class="navlinks">
        <a class="hide-small" href="/#how">Cum funcționează</a>
        <a class="hide-small" href="/#pricing">Prețuri</a>
        <NuxtLink to="/login">Autentificare</NuxtLink>
        <NuxtLink class="button" to="/signup">Creează cont</NuxtLink>
      </nav>
    </header>
    <slot />
  </div>
</template>
