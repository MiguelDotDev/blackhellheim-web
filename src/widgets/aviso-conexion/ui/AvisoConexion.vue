<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

// shortcut: `navigator.onLine` solo detecta la falta de red local; el fallo de las peticiones se trata en la etapa 3.
const sinRed = ref(false)
const mirar = () => (sinRed.value = !navigator.onLine)
onMounted(() => {
  mirar() // tras montar la región: así el texto inicial también se anuncia
  window.addEventListener('online', mirar)
  window.addEventListener('offline', mirar)
})
onBeforeUnmount(() => {
  window.removeEventListener('online', mirar)
  window.removeEventListener('offline', mirar)
})
</script>

<template>
  <div
    role="status"
    data-aviso-conexion
  >
    <p
      v-if="sinRed"
      class="border-b border-aviso bg-tarjeta px-4 py-2 text-center text-sm text-aviso sm:px-6"
    >
      <span aria-hidden="true">⚠ </span>Sin conexión. Lo que necesite internet no funcionará hasta que vuelva la red.
    </p>
  </div>
</template>
