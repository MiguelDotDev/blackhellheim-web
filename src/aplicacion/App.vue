<script setup lang="ts">
import { RouterView } from 'vue-router'
import { EncabezadoSesion } from '@/widgets/encabezado-sesion'
import { IconoCarrito } from '@/widgets/icono-carrito'
import { useFocoDePagina } from './enrutador/foco'

const anuncio = useFocoDePagina()
</script>

<template>
  <EncabezadoSesion>
    <IconoCarrito />
  </EncabezadoSesion>
  <p
    data-anuncio-pagina
    aria-live="polite"
    class="sr-only"
  >
    {{ anuncio }}
  </p>
  <RouterView />
</template>
