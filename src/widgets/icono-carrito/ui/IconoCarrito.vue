<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useCarrito } from '@/entidades/carrito'

const carrito = useCarrito()
const nombre = computed(() => {
  const n = carrito.cuantas
  if (!n) return 'Carrito, vacío'
  return `Carrito, ${n} ${n === 1 ? 'playera distinta' : 'playeras distintas'}`
})
</script>

<template>
  <RouterLink
    to="/carrito"
    :aria-label="nombre"
    class="inline-flex min-h-11 items-center gap-2 no-underline"
  >
    <span class="underline">Carrito</span>{{ ' ' }}
    <span
      v-if="carrito.cuantas"
      aria-hidden="true"
      class="rounded-full bg-primario px-2 text-sm font-semibold text-sobre-primario"
    >{{ carrito.cuantas }}</span>
  </RouterLink>
</template>
