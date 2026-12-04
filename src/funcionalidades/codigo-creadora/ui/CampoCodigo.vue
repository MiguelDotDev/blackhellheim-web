<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, useTemplateRef } from 'vue'
import { crearClienteApi, type Resultado } from '@/compartido/api'
import { useSesion } from '@/entidades/sesion'
import { validarCodigo } from '../api/validar'
import { FORMATO_CODIGO, normalizarCodigo } from '../lib/normalizar'

defineProps<{ disabled?: boolean }>()
const texto = defineModel<string>('texto', { required: true })
/** Código ya validado, normalizado; es el único que viaja con el pedido. */
const aplicado = defineModel<string>('aplicado', { required: true })
const error = defineModel<string>('error', { required: true })
const sesion = useSesion()
const validando = ref(false)
/** Segundos que faltan tras un 429. */
const espera = ref(0)
const campo = useTemplateRef('campo')
let reloj: ReturnType<typeof setInterval> | undefined
let montado = true

const enfocar = () => campo.value?.focus()
async function mostrar(mensaje: string) {
  error.value = mensaje
  await nextTick()
  enfocar()
}
function escribir(valor: string) {
  texto.value = valor
  error.value = ''
  if (normalizarCodigo(valor) !== aplicado.value) aplicado.value = ''
}
function quitar() {
  escribir('')
  enfocar()
}
function esperar(segundos: number) {
  clearInterval(reloj)
  espera.value = segundos
  reloj = setInterval(() => {
    if (--espera.value <= 0) clearInterval(reloj)
  }, 1000)
}
function describir(r: Extract<Resultado<unknown>, { ok: false }>) {
  if (r.estado === 429) return `Demasiados intentos. Espera ${espera.value} segundos antes de volver a validar.`
  if (r.estado === 400) return r.errores?.codigo?.[0] ?? 'Ese código no está disponible.'
  if (r.estado === 401) return 'Tu sesión terminó. Inicia sesión de nuevo para validar el código.'
  if (r.estado === 0) return 'No hay conexión: no pudimos validar el código. Reintenta o quítalo para continuar sin él.'
  return 'El servidor no pudo validar el código. Reintenta o quítalo para continuar sin él.'
}

async function aplicar() {
  if (validando.value || espera.value > 0) return
  const codigo = normalizarCodigo(texto.value)
  if (!codigo) return mostrar(texto.value.trim() ? FORMATO_CODIGO : 'Escribe un código o deja el campo vacío.')
  validando.value = true
  error.value = ''
  const r = await validarCodigo(crearClienteApi(undefined, { obtenerToken: () => sesion.token, renovar: sesion.renovar }), codigo)
  if (!montado) return
  validando.value = false
  if (!r.ok && r.estado === 429) esperar(r.espera ?? 60)
  // El texto cambió mientras se validaba: la respuesta ya no corresponde.
  if (normalizarCodigo(texto.value) !== codigo) return
  if (r.ok) aplicado.value = r.data.codigo
  else {
    aplicado.value = ''
    await mostrar(describir(r))
  }
}

onBeforeUnmount(() => {
  montado = false
  clearInterval(reloj)
})
defineExpose({ enfocar })
const boton = 'min-h-11 rounded border border-borde px-4 py-2 text-texto hover:border-texto-secundario aria-disabled:cursor-not-allowed aria-disabled:opacity-60'
</script>

<template>
  <div>
    <label
      for="codigo-creadora"
      class="mb-1 block"
    >Código de creadora (opcional)</label>
    <div class="flex flex-wrap gap-2">
      <input
        id="codigo-creadora"
        ref="campo"
        name="codigoCreadora"
        autocomplete="off"
        autocapitalize="characters"
        spellcheck="false"
        :value="texto"
        :readonly="disabled"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="error ? 'codigo-ayuda codigo-error' : 'codigo-ayuda'"
        class="min-h-11 rounded border border-borde bg-tarjeta px-3 text-texto"
        @input="escribir(($event.target as HTMLInputElement).value)"
        @keydown.enter.prevent="aplicar"
      >
      <button
        type="button"
        data-validar-codigo
        :aria-disabled="disabled || validando || espera > 0"
        :class="boton"
        @click="disabled || aplicar()"
      >
        {{ espera > 0 ? `Aplicar (espera ${espera} s)` : 'Aplicar código' }}
      </button>
      <button
        v-if="texto"
        type="button"
        data-quitar-codigo
        :aria-disabled="disabled"
        :class="boton"
        @click="disabled || quitar()"
      >
        Quitar código
      </button>
    </div>
    <p
      id="codigo-ayuda"
      class="mt-1 text-sm text-texto-secundario"
    >
      Sirve para saber qué creadora te recomendó; no cambia el precio.
    </p>
    <p
      v-if="error"
      id="codigo-error"
      data-error-codigo
      role="alert"
      class="mt-1"
    >
      <span aria-hidden="true">⚠ </span>{{ error }}
    </p>
    <p
      role="status"
      data-estado-codigo
      class="min-h-6 text-sm"
    >
      {{ validando ? 'Validando el código…' : aplicado ? `Código ${aplicado} aplicado. No cambia el precio ni el total.` : '' }}
    </p>
  </div>
</template>
