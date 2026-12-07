<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { formatearFecha } from '@/compartido/lib'
import { formatearPrecio } from '../lib/precio'
import type { ResumenPlayera } from '../modelo/tipos'
import ImagenProducto from './ImagenProducto.vue'

defineProps<{ playera: ResumenPlayera; guardadoEn?: number }>()
</script>

<template>
  <RouterLink
    :to="`/catalogo/${encodeURIComponent(playera.slug)}`"
    class="bh-tarjeta flex h-full flex-col gap-2 rounded border border-borde bg-tarjeta p-3 text-texto no-underline"
  >
    <!-- Limitación: la API aún no trae portada con mockup; `imagenUrl` es la primera imagen. -->
    <ImagenProducto
      :src="playera.imagenUrl"
      :alt="playera.nombre"
      diferida
    />
    <span class="line-clamp-3 min-h-[3.9em] font-titulo text-[0.8rem] font-semibold uppercase leading-snug tracking-wide sm:text-sm sm:tracking-wider">{{ playera.nombre }}</span>
    <span
      v-if="playera.precioDesdeMxn !== null"
      class="text-acento"
    >Desde {{ formatearPrecio(playera.precioDesdeMxn) }}</span>
    <span v-else>{{ formatearPrecio(null) }}</span>
    <span
      v-if="guardadoEn !== undefined"
      class="text-sm text-aviso"
    >Guardado el {{ formatearFecha(guardadoEn) }}</span>
    <span class="line-clamp-1 text-sm text-texto-secundario">Colores: {{ playera.colores.map((c) => c.nombre).join(', ') }}</span>
  </RouterLink>
</template>
