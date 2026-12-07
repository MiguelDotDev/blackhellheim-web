<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { BannerMarca, FileteMarca, IconoMarca, TituloMarca } from '@/compartido/ui'

const boton = 'bh-boton-cta inline-flex min-h-11 items-center justify-center gap-2 rounded bg-primario px-6 py-3 font-semibold text-sobre-primario no-underline hover:bg-primario-hover'
</script>

<template>
  <main class="mx-auto max-w-5xl px-4 py-6 text-texto sm:px-6 md:py-10">
    <BannerMarca
      variante="hero"
      class="bh-esquinas"
    >
      <div class="flex min-h-[18rem] flex-col justify-end gap-4 sm:min-h-[20rem] sm:max-w-xl">
        <p class="text-xs uppercase tracking-[0.4em] text-acento">
          Tienda alternativa
        </p>
        <TituloMarca />
        <p class="max-w-md text-base text-texto-secundario sm:text-lg">
          Playeras de estética oscura y gótica, con diseños de creadoras.
        </p>
        <div>
          <RouterLink
            to="/catalogo"
            :class="boton"
          >
            Ver catálogo <IconoMarca
              nombre="rombo"
              class="size-3"
            />
          </RouterLink>
        </div>
      </div>
    </BannerMarca>

    <FileteMarca />

    <h2 class="bh-titulo mb-4">
      Explora
    </h2>
    <div class="grid gap-4 sm:grid-cols-2">
      <BannerMarca
        variante="promo"
        tono="violeta"
      >
        <h3 class="mb-1 text-lg">
          Todos los diseños
        </h3>
        <p class="mb-3 text-sm text-texto-secundario">
          Filtra por color, talla y precio.
        </p>
        <RouterLink
          to="/catalogo"
          class="inline-flex min-h-11 items-center"
        >
          Ir al catálogo →
        </RouterLink>
      </BannerMarca>
      <BannerMarca
        variante="promo"
        tono="plata"
      >
        <h3 class="mb-1 text-lg">
          Tu lista de deseos
        </h3>
        <p class="mb-3 text-sm text-texto-secundario">
          Guarda las que más te gusten para después.
        </p>
        <RouterLink
          to="/deseos"
          class="inline-flex min-h-11 items-center"
        >
          Ver mi lista →
        </RouterLink>
      </BannerMarca>
    </div>
  </main>
</template>
