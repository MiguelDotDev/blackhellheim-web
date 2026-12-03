<script setup lang="ts">
import { formatearPrecio } from '@/entidades/producto'
import type { MetodoEnvio } from '../api/cotizar'

defineProps<{ metodos: MetodoEnvio[] }>()
const elegido = defineModel<string>({ required: true })
</script>

<template>
  <p v-if="!metodos.length">
    No hay métodos de envío para ese domicilio. Revisa el código postal y la ciudad.
  </p>
  <fieldset
    v-else
    class="flex flex-col gap-3"
  >
    <legend class="mb-2">
      Método de envío
    </legend>
    <label
      v-for="m in metodos"
      :key="m.id"
      class="flex min-h-11 gap-3 rounded border border-borde bg-tarjeta p-3"
    >
      <input
        v-model="elegido"
        type="radio"
        name="metodo-envio"
        :value="m.id"
      >
      <span class="flex flex-col">
        <span>{{ m.nombre }}: {{ formatearPrecio(m.costoMxn) }}</span>
        <span class="text-sm text-texto-secundario">Llega en {{ m.diasMinimos }} a {{ m.diasMaximos }} días</span>
        <span
          v-if="m.avisoAduanal"
          class="text-sm text-texto-secundario"
        >{{ m.avisoAduanal }}</span>
      </span>
    </label>
  </fieldset>
</template>
