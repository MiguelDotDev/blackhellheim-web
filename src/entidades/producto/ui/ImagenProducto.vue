<script setup lang="ts">
import { ref, watch } from 'vue'

const props = defineProps<{ src: string | null; alt: string; diferida?: boolean }>()
const rota = ref(false)
watch(() => props.src, () => { rota.value = false })
</script>

<template>
  <img
    v-if="src && !rota"
    :src="src"
    :alt="alt"
    :loading="diferida ? 'lazy' : 'eager'"
    class="aspect-square w-full rounded bg-tarjeta object-contain"
    @error="rota = true"
  >
  <span
    v-else
    role="img"
    :aria-label="alt"
    class="flex aspect-square w-full items-center justify-center rounded bg-tarjeta p-2 text-center text-sm text-texto-secundario"
  >Imagen no disponible</span>
</template>
