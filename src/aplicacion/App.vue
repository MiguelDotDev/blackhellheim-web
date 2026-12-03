<script setup lang="ts">
import { RouterView } from 'vue-router'
import { EncabezadoSesion } from '@/widgets/encabezado-sesion'
import { IconoCarrito } from '@/widgets/icono-carrito'
</script>

<template>
  <EncabezadoSesion>
    <IconoCarrito />
  </EncabezadoSesion>
  <RouterView />
</template>
