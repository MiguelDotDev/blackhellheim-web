<script setup lang="ts">
/** `enCurso`: hay una tarea que una recarga perdería. */
defineProps<{ hay: boolean; enCurso?: boolean }>()
defineEmits<{ actualizar: [] }>()
</script>

<template>
  <div
    role="status"
    data-aviso-version
  >
    <div
      v-if="hay"
      class="flex flex-wrap items-center justify-center gap-3 border-b border-borde bg-tarjeta px-4 py-2 text-sm text-texto sm:px-6"
    >
      <p>Hay una versión nueva de la tienda.<span v-if="enCurso"> Podrás actualizar al terminar esta pantalla.</span></p>
      <button
        v-if="!enCurso"
        type="button"
        class="min-h-11 rounded border border-borde px-3 py-1 hover:border-texto-secundario"
        @click="$emit('actualizar')"
      >
        Actualizar
      </button>
    </div>
  </div>
</template>
