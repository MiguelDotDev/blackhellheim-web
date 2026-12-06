<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { useSesion } from '@/entidades/sesion'
import { describirFalloResena, guardarMiResena, type MiResena } from '../api/resenas'

const props = defineProps<{ slug: string; inicial: MiResena | null; sinRed: boolean }>()
const emitir = defineEmits<{ guardada: []; sinCompra: []; cancelar: [] }>()
const sesion = useSesion()

const estrellas = ref<number | undefined>(props.inicial ? Number(props.inicial.estrellas) : undefined)
const comentario = ref(props.inicial?.comentario ?? '')
const alias = ref(props.inicial?.alias ?? '')
const errores = ref<Partial<Record<'estrellas' | 'comentario' | 'alias', string>>>({})
const fallo = ref('')
const enviando = ref(false)
const esperando = ref(false)
let reloj: ReturnType<typeof setTimeout> | undefined
onBeforeUnmount(() => clearTimeout(reloj))
const formulario = useTemplateRef('formulario')
// Con reseña inicial, el formulario solo se monta al pulsar «Editar», que desaparece.
onMounted(() => {
  if (props.inicial) formulario.value?.querySelector<HTMLInputElement>('input:checked')?.focus()
})

async function enfocarFallo() {
  await nextTick()
  const objetivo = formulario.value?.querySelector<HTMLElement>('[aria-invalid="true"], fieldset[aria-describedby] input')
  ;(objetivo ?? formulario.value?.querySelector<HTMLElement>('[role="alert"]'))?.focus()
}

async function enviar() {
  if (enviando.value || esperando.value || props.sinRed) return
  fallo.value = ''
  errores.value = estrellas.value ? {} : { estrellas: 'Elige de 1 a 5 estrellas.' }
  if (!estrellas.value) return enfocarFallo()
  enviando.value = true
  const r = await guardarMiResena(sesion, props.slug, { estrellas: estrellas.value, comentario: comentario.value.trim() || null, alias: alias.value.trim() || null })
  enviando.value = false
  if (r.ok) return emitir('guardada')
  if (r.estado === 403 && r.codigo === 'compra_requerida') return emitir('sinCompra')
  errores.value = { estrellas: r.errores?.estrellas?.[0], comentario: r.errores?.comentario?.[0], alias: r.errores?.alias?.[0] }
  fallo.value = describirFalloResena(r)
  if (r.estado === 429) {
    esperando.value = true
    reloj = setTimeout(() => {
      esperando.value = false
      fallo.value = ''
    }, (r.espera ?? 60) * 1000)
  }
  await enfocarFallo()
}
const campo = 'w-full rounded border border-borde bg-tarjeta px-3 py-2 text-texto'
</script>

<template>
  <form
    ref="formulario"
    novalidate
    aria-label="Tu reseña"
    @submit.prevent="enviar"
  >
    <fieldset
      data-campos
      :disabled="sinRed"
      class="flex flex-col gap-4 disabled:opacity-60"
    >
      <p
        v-if="fallo"
        role="alert"
        tabindex="-1"
        class="rounded border border-error p-3"
      >
        <span aria-hidden="true">⚠ </span>{{ fallo }}
      </p>
      <!-- Radios nativos: las flechas cambian la calificación y el lector anuncia «N estrellas». -->
      <fieldset :aria-describedby="errores.estrellas ? 'resena-estrellas-error' : undefined">
        <legend class="mb-1">
          Calificación
        </legend>
        <div class="flex flex-wrap gap-2">
          <label
            v-for="n in 5"
            :key="n"
            class="flex min-h-11 cursor-pointer items-center gap-1 rounded border border-borde px-3 has-checked:border-primario has-checked:bg-tarjeta"
          >
            <input
              v-model="estrellas"
              type="radio"
              name="estrellas"
              :value="n"
              required
              @change="errores.estrellas = undefined"
            >
            <span aria-hidden="true">{{ n }} ★</span>
            <span class="sr-only">{{ n }} {{ n === 1 ? 'estrella' : 'estrellas' }}</span>
          </label>
        </div>
        <p
          v-if="errores.estrellas"
          id="resena-estrellas-error"
          class="mt-1"
        >
          <span aria-hidden="true">⚠ </span>{{ errores.estrellas }}
        </p>
      </fieldset>
      <div>
        <label
          for="resena-comentario"
          class="mb-1 block"
        >Comentario (opcional)</label>
        <textarea
          id="resena-comentario"
          v-model="comentario"
          name="comentario"
          rows="4"
          maxlength="1000"
          :aria-invalid="errores.comentario ? 'true' : undefined"
          :aria-describedby="errores.comentario ? 'resena-contador resena-comentario-error' : 'resena-contador'"
          :class="campo"
          @input="errores.comentario = undefined"
        />
        <p
          id="resena-contador"
          class="text-sm text-texto-secundario"
        >
          {{ comentario.length }} de 1000 caracteres
        </p>
        <p
          v-if="errores.comentario"
          id="resena-comentario-error"
        >
          <span aria-hidden="true">⚠ </span>{{ errores.comentario }}
        </p>
      </div>
      <div>
        <label
          for="resena-alias"
          class="mb-1 block"
        >Nombre a mostrar (opcional, sin «@»)</label>
        <input
          id="resena-alias"
          v-model="alias"
          name="alias"
          maxlength="40"
          autocomplete="off"
          :aria-invalid="errores.alias ? 'true' : undefined"
          :aria-describedby="errores.alias ? 'resena-alias-error' : undefined"
          :class="['min-h-11', campo]"
          @input="errores.alias = undefined"
        >
        <p
          v-if="errores.alias"
          id="resena-alias-error"
        >
          <span aria-hidden="true">⚠ </span>{{ errores.alias }}
        </p>
      </div>
      <div class="flex flex-wrap gap-3">
        <button
          type="submit"
          :disabled="esperando"
          :aria-disabled="enviando"
          class="min-h-11 rounded bg-primario px-4 py-2 font-semibold text-sobre-primario hover:bg-primario-hover disabled:opacity-60"
        >
          {{ enviando ? 'Guardando…' : inicial ? 'Guardar cambios' : 'Publicar reseña' }}
        </button>
        <button
          v-if="inicial"
          type="button"
          class="min-h-11 rounded border border-borde px-4 py-2 text-texto"
          @click="emitir('cancelar')"
        >
          Cancelar
        </button>
      </div>
    </fieldset>
  </form>
</template>
