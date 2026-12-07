<script setup lang="ts">
import { computed } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import { BuscadorGlobal } from '@/widgets/buscador'
import { AvisoConexion } from '@/widgets/aviso-conexion'
import { EncabezadoSesion } from '@/widgets/encabezado-sesion'
import { AvisoVersion } from '@/widgets/aviso-version'
import { IconoCarrito } from '@/widgets/icono-carrito'
import { IconoNotificaciones } from '@/widgets/icono-notificaciones'
import { useFocoDePagina } from './enrutador/foco'
import { actualizar, hayVersionNueva } from './pwa'

const anuncio = useFocoDePagina()
const ruta = useRoute()
/** Pantallas con datos solo en memoria (checkout, formulario de diseño): recargar los perdería. */
const enCurso = computed(() => /^(checkout|admin-diseno(-nuevo)?)$/.test(String(ruta.name)))
</script>

<template>
  <EncabezadoSesion>
    <template #buscar>
      <BuscadorGlobal />
    </template>
    <IconoNotificaciones />
    <IconoCarrito />
  </EncabezadoSesion>
  <AvisoConexion />
  <AvisoVersion
    :hay="hayVersionNueva"
    :en-curso="enCurso"
    @actualizar="actualizar"
  />
  <p
    data-anuncio-pagina
    aria-live="polite"
    class="sr-only"
  >
    {{ anuncio }}
  </p>
  <RouterView />
</template>
