<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { BannerMarca } from '@/compartido/ui'
</script>

<template>
  <main class="mx-auto max-w-md px-4 py-8 sm:px-6">
    <BannerMarca
      variante="categoria"
      tono="plata"
      class="bh-esquinas mb-6"
    >
      <h1 class="text-3xl text-texto">
        Sin permiso
      </h1>
    </BannerMarca>
    <p
      class="mb-4 flex gap-2 rounded border border-error bg-tarjeta p-3 text-texto"
      role="alert"
    >
      <span
        aria-hidden="true"
        class="text-error"
      >⚠</span>Tu cuenta no tiene permiso para ver esta página.
    </p>
    <RouterLink
      to="/"
      class="inline-flex min-h-11 items-center"
    >
      Volver al inicio
    </RouterLink>
  </main>
</template>
