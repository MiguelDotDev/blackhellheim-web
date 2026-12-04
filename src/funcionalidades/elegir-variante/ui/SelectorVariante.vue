<script setup lang="ts">
import { computed, useId } from 'vue'
import { formatearPrecio, type Playera } from '@/entidades/producto'
import { buscarVariante, hayDisponible } from '../modelo/eleccion'

/** `guardado`: precio y existencia son los de la copia, no los actuales. */
const props = defineProps<{ playera: Playera; guardado?: boolean }>()
const color = defineModel<string>('color', { required: true })
const talla = defineModel<string>('talla', { required: true })
const id = useId()
const variante = computed(() => buscarVariante(props.playera, color.value, talla.value))

const opcion = 'flex min-h-11 cursor-pointer items-center gap-2 rounded border border-borde px-3 py-2 has-checked:border-acento has-checked:bg-tarjeta'
</script>

<template>
  <div class="flex flex-col gap-4">
    <fieldset>
      <legend class="mb-2 font-semibold">
        Color
      </legend>
      <div class="flex flex-wrap gap-2">
        <label
          v-for="c in playera.colores"
          :key="c.nombre"
          :class="opcion"
        >
          <input
            v-model="color"
            type="radio"
            :name="`${id}-color`"
            :value="c.nombre"
          >
          <span
            aria-hidden="true"
            class="size-4 rounded-full border border-texto-secundario"
            :style="{ backgroundColor: c.codigo }"
          />
          <span :class="{ 'line-through': !hayDisponible(playera, c.nombre, '') }">{{ c.nombre }}</span>
          <span
            v-if="!hayDisponible(playera, c.nombre, '')"
            class="text-sm text-texto-secundario"
          >(agotado)</span>
        </label>
      </div>
    </fieldset>
    <fieldset>
      <legend class="mb-2 font-semibold">
        Talla
      </legend>
      <div class="flex flex-wrap gap-2">
        <label
          v-for="t in playera.tallas"
          :key="t"
          :class="opcion"
        >
          <input
            v-model="talla"
            type="radio"
            :name="`${id}-talla`"
            :value="t"
          >
          <span :class="{ 'line-through': !hayDisponible(playera, color, t) }">{{ t }}</span>
          <span
            v-if="!hayDisponible(playera, color, t)"
            class="text-sm text-texto-secundario"
          >(no disponible)</span>
        </label>
      </div>
    </fieldset>
    <p
      aria-live="polite"
      class="text-2xl"
      data-precio
    >
      <template v-if="variante">
        {{ formatearPrecio(variante.precioMxn) }}
        <span class="block text-base text-texto-secundario">
          <template v-if="guardado">Precio guardado, puede haber cambiado. {{ variante.disponible ? 'Disponible' : 'No disponible' }} al guardar.</template>
          <template v-else>{{ variante.disponible ? 'Disponible' : 'No disponible' }}</template>
        </span>
      </template>
      <span
        v-else
        class="text-base text-texto-secundario"
      >Elige color y talla para ver el precio.</span>
    </p>
  </div>
</template>
