<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { BannerMarca } from '@/compartido/ui'
</script>

<template>
  <main class="mx-auto max-w-md px-4 py-8 text-texto sm:px-6">
    <BannerMarca
      variante="categoria"
      class="bh-esquinas mb-6"
    >
      <p
        aria-hidden="true"
        class="font-gotica text-7xl leading-none text-sangre"
      >
        404
      </p>
      <h1 class="mt-2 text-2xl">
        Página no encontrada
      </h1>
    </BannerMarca>
    <p class="mb-4">
      La dirección que buscas no existe.
    </p>
    <RouterLink
      to="/"
      class="inline-flex min-h-11 items-center"
    >
      Volver al inicio
    </RouterLink>
  </main>
</template>
