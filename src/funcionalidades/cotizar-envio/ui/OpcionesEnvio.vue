<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { formatearPrecio } from '@/entidades/producto'
import type { MetodoEnvio } from '../api/cotizar'

defineProps<{ metodos: MetodoEnvio[]; error?: string }>()
const elegido = defineModel<string>({ required: true })
const grupo = useTemplateRef('grupo')
defineExpose({ enfocar: () => grupo.value?.querySelector('input')?.focus() })
</script>

<template>
  <p v-if="!metodos.length">
    No hay métodos de envío para ese domicilio. Revisa el código postal y la ciudad.
  </p>
  <fieldset
    v-else
    ref="grupo"
    :aria-describedby="error ? 'error-metodo-envio' : undefined"
    class="flex flex-col gap-3"
  >
    <legend class="mb-2">
      Método de envío
    </legend>
    <p
      v-if="error"
      id="error-metodo-envio"
      role="alert"
      class="text-sm"
    >
      <span
        aria-hidden="true"
        class="text-error"
      >⚠ </span>{{ error }}
    </p>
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
