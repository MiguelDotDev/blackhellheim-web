<script setup lang="ts">
import { ref, watch } from 'vue'
import { ImagenProducto } from '@/entidades/producto'

const props = defineProps<{ imagenes: string[]; titulo: string }>()
const actual = ref(0)
watch(() => props.imagenes.join(), () => { actual.value = 0 })
const alt = (i: number) => (props.imagenes.length > 1 ? `${props.titulo}, imagen ${i + 1} de ${props.imagenes.length}` : props.titulo)
</script>

<template>
  <div class="flex flex-col gap-3">
    <ImagenProducto
      data-principal
      :src="imagenes[actual] ?? null"
      :alt="alt(actual)"
    />
    <ul
      v-if="imagenes.length > 1"
      aria-label="Galería"
      class="flex flex-wrap gap-2"
    >
      <li
        v-for="(url, i) in imagenes"
        :key="url"
        class="w-20"
      >
        <button
          type="button"
          :aria-pressed="i === actual"
          class="block w-full rounded border-2 border-borde aria-pressed:border-acento"
          @click="actual = i"
        >
          <ImagenProducto
            :src="url"
            :alt="`Ver ${alt(i)}`"
            diferida
          />
        </button>
      </li>
    </ul>
  </div>
</template>
