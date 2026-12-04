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
    class="flex h-full flex-col gap-2 rounded border border-borde bg-tarjeta p-3 text-texto no-underline hover:border-texto-secundario"
  >
    <!-- Limitación: la API aún no trae portada con mockup; `imagenUrl` es la primera imagen. -->
    <ImagenProducto
      :src="playera.imagenUrl"
      :alt="playera.nombre"
      diferida
    />
    <span class="font-semibold">{{ playera.nombre }}</span>
    <span v-if="playera.precioDesdeMxn !== null">Desde {{ formatearPrecio(playera.precioDesdeMxn) }}</span>
    <span v-else>{{ formatearPrecio(null) }}</span>
    <span
      v-if="guardadoEn !== undefined"
      class="text-sm text-aviso"
    >Guardado el {{ formatearFecha(guardadoEn) }}</span>
    <span class="text-sm text-texto-secundario">Colores: {{ playera.colores.map((c) => c.nombre).join(', ') }}</span>
  </RouterLink>
</template>
