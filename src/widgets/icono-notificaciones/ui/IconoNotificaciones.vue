<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useNotificaciones } from '@/funcionalidades/notificaciones'
import { useSesion } from '@/entidades/sesion'
import { IconoMarca } from '@/compartido/ui'

const sesion = useSesion()
const notificaciones = useNotificaciones()
const ruta = useRoute()
const nombre = computed(() => {
  const n = notificaciones.noLeidas
  return n ? `Notificaciones ${n} sin leer` : 'Notificaciones, sin avisos nuevos'
})
const refrescar = () => void notificaciones.refrescar()
const alEnfocar = () => document.visibilityState !== 'hidden' && refrescar()

// Sondeo suave: al navegar y al volver a enfocar la pestaña (con tope en la tienda).
watch(() => ruta.fullPath, refrescar)
onMounted(() => {
  refrescar()
  document.addEventListener('visibilitychange', alEnfocar)
})
onBeforeUnmount(() => document.removeEventListener('visibilitychange', alEnfocar))
</script>

<template>
  <RouterLink
    v-if="sesion.activa"
    to="/notificaciones"
    :aria-label="nombre"
    class="bh-nav-item min-h-11 no-underline"
  >
    <IconoMarca nombre="avisos" />
    <span class="bh-etiqueta">Notificaciones</span>{{ ' ' }}
    <span
      v-if="notificaciones.noLeidas"
      aria-hidden="true"
      class="bh-insignia"
    >{{ notificaciones.noLeidas > 99 ? '99+' : notificaciones.noLeidas }}</span>
  </RouterLink>
</template>
