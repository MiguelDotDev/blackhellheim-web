<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { CAMPOS_DOMICILIO, normalizar, validarDomicilio, type CampoDomicilio, type Domicilio, type ErroresDomicilio } from '../lib/validar'

const modelo = defineModel<Domicilio>({ required: true })
const props = defineProps<{ erroresServidor?: ErroresDomicilio }>()
const emit = defineEmits<{ enviar: [Domicilio] }>()
const locales = ref<ErroresDomicilio>({})
const errores = computed<ErroresDomicilio>(() => ({ ...props.erroresServidor, ...locales.value }))
const conError = computed(() => CAMPOS_DOMICILIO.filter(({ campo }) => errores.value[campo]))
const resumen = useTemplateRef('resumen')
const formulario = useTemplateRef('formulario')
const id = (campo: CampoDomicilio) => `domicilio-${campo}`

async function enfocarResumen() {
  await nextTick()
  resumen.value?.focus()
}
watch(() => props.erroresServidor, (e) => { if (e && Object.keys(e).length) void enfocarResumen() }, { immediate: true })

function escribir(campo: CampoDomicilio, evento: Event) {
  modelo.value = { ...modelo.value, [campo]: (evento.target as HTMLInputElement).value }
}
const enfocar = (campo: CampoDomicilio) => (formulario.value?.querySelector(`#${id(campo)}`) as HTMLElement | null)?.focus()
function enviar() {
  locales.value = validarDomicilio(modelo.value)
  if (Object.keys(locales.value).length) return void enfocarResumen()
  emit('enviar', normalizar(modelo.value))
}
const descripcion = (campo: CampoDomicilio, ayuda?: string) =>
  [ayuda && `${id(campo)}-ayuda`, errores.value[campo] && `${id(campo)}-error`].filter(Boolean).join(' ') || undefined
</script>

<template>
  <form
    ref="formulario"
    data-domicilio
    class="flex flex-col gap-4"
    novalidate
    @submit.prevent="enviar"
  >
    <div
      v-if="conError.length"
      ref="resumen"
      data-resumen-errores
      tabindex="-1"
      role="group"
      aria-labelledby="titulo-errores"
      class="rounded border border-error p-3"
    >
      <p id="titulo-errores">
        <span aria-hidden="true">⚠ </span>Revisa estos datos:
      </p>
      <ul>
        <li
          v-for="c in conError"
          :key="c.campo"
        >
          <a
            :href="`#${id(c.campo)}`"
            class="inline-flex min-h-11 items-center"
            @click.prevent="enfocar(c.campo)"
          >{{ c.etiqueta }}: {{ errores[c.campo] }}</a>
        </li>
      </ul>
    </div>
    <div
      v-for="c in CAMPOS_DOMICILIO"
      :key="c.campo"
      class="flex flex-col gap-1"
    >
      <label :for="id(c.campo)">{{ c.etiqueta }}</label>
      <p
        v-if="c.ayuda"
        :id="`${id(c.campo)}-ayuda`"
        class="text-sm text-texto-secundario"
      >
        {{ c.ayuda }}
      </p>
      <input
        :id="id(c.campo)"
        :name="c.campo"
        :value="modelo[c.campo]"
        :autocomplete="c.autocompletar"
        :maxlength="c.campo === 'telefono' ? undefined : c.max"
        :type="c.campo === 'telefono' ? 'tel' : 'text'"
        :inputmode="c.campo === 'codigoPostal' ? 'numeric' : undefined"
        required
        :aria-invalid="Boolean(errores[c.campo])"
        :aria-describedby="descripcion(c.campo, c.ayuda)"
        class="min-h-11 rounded border border-borde bg-fondo px-3 py-2 text-texto"
        @input="escribir(c.campo, $event)"
      >
      <p
        v-if="errores[c.campo]"
        :id="`${id(c.campo)}-error`"
        class="text-sm"
      >
        <span
          aria-hidden="true"
          class="text-error"
        >⚠ </span>{{ errores[c.campo] }}
      </p>
    </div>
    <button
      type="submit"
      class="min-h-11 rounded bg-primario px-4 py-2 font-semibold text-sobre-primario hover:bg-primario-hover"
    >
      Continuar al envío
    </button>
  </form>
</template>
