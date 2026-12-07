<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useCarrito } from '@/entidades/carrito'
import { IconoMarca } from '@/compartido/ui'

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
    class="bh-nav-item min-h-11 no-underline"
  >
    <IconoMarca nombre="carrito" />
    <span class="bh-etiqueta">Carrito</span>{{ ' ' }}
    <span
      v-if="carrito.cuantas"
      aria-hidden="true"
      class="bh-insignia"
    >{{ carrito.cuantas }}</span>
  </RouterLink>
</template>
