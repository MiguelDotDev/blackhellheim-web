<script setup lang="ts">
import { computed, nextTick, onMounted, ref, shallowRef, useTemplateRef } from 'vue'
import { RouterLink } from 'vue-router'
import { crearClienteApi, type Resultado } from '@/compartido/api'
import { formatearFecha } from '@/entidades/pedido'
import { useSesion } from '@/entidades/sesion'
import { FORMATO_CODIGO, normalizarCodigo } from '@/funcionalidades/codigo-creadora'
import { crearCodigo, listarCodigos, TAMANO, type CodigoCreadora } from '../api/codigos'

type Fallido = Extract<Resultado<unknown>, { ok: false }>
type Campo = 'codigo' | 'nombreCreadora'
const sesion = useSesion()
const api = () => crearClienteApi(undefined, { obtenerToken: () => sesion.token, renovar: sesion.renovar })

function describir(r: Fallido, accion: string) {
  if (r.estado === 401) return { mensaje: 'Tu sesión terminó. Inicia sesión de nuevo.', acceso: true }
  if (r.estado === 403) return { mensaje: 'No tienes permiso para administrar códigos de creadora.' }
  if (r.estado === 0) return { mensaje: `No hay conexión: no pudimos ${accion}. Revisa tu red y reintenta.` }
  return { mensaje: [`No pudimos ${accion}.`, r.detalle].filter(Boolean).join(' ') }
}

const codigos = shallowRef<CodigoCreadora[]>([])
const pagina = ref(1)
const total = ref(0)
const paginas = computed(() => Math.max(1, Math.ceil(total.value / TAMANO)))
const cargando = ref(true)
const falloLista = shallowRef<ReturnType<typeof describir>>()
const titulo = useTemplateRef('titulo')
/** Las respuestas de consultas anteriores se ignoran. */
let version = 0

async function cargar(cual = pagina.value) {
  const mia = ++version
  cargando.value = true
  falloLista.value = undefined
  const r = await listarCodigos(api(), cual)
  if (mia !== version) return
  cargando.value = false
  if (!r.ok) return void (falloLista.value = describir(r, 'cargar los códigos'))
  codigos.value = r.data.elementos
  pagina.value = cual
  total.value = Number(r.data.total)
}
function ir(cual: number) {
  if (!cargando.value && cual >= 1 && cual <= paginas.value) void cargar(cual)
}
function reintentar() {
  // El botón desaparece al consultar: el foco no debe caer en `body`.
  titulo.value?.focus()
  void cargar()
}
onMounted(() => cargar())

const valores = ref<Record<Campo, string>>({ codigo: '', nombreCreadora: '' })
const errores = ref<Partial<Record<Campo, string>>>({})
const falloAlta = shallowRef<ReturnType<typeof describir>>()
const guardando = ref(false)
const creado = ref('')
const formulario = useTemplateRef('formulario')
const aviso = useTemplateRef('aviso')
const campos: { campo: Campo; etiqueta: string; max: number }[] = [
  { campo: 'codigo', etiqueta: 'Código (4 a 20 letras o números)', max: 40 },
  { campo: 'nombreCreadora', etiqueta: 'Nombre de la creadora', max: 120 },
]

async function enfocarFallo() {
  await nextTick()
  const primero = campos.find((c) => errores.value[c.campo])
  if (primero) formulario.value?.querySelector<HTMLInputElement>(`#alta-${primero.campo}`)?.focus()
  else aviso.value?.focus()
}

async function guardar() {
  if (guardando.value) return
  falloAlta.value = undefined
  creado.value = ''
  const codigo = normalizarCodigo(valores.value.codigo)
  const nombreCreadora = valores.value.nombreCreadora.trim()
  errores.value = {
    ...(!codigo && { codigo: FORMATO_CODIGO }),
    ...(!nombreCreadora && { nombreCreadora: 'El nombre de la creadora es obligatorio.' }),
  }
  if (!codigo || !nombreCreadora) return enfocarFallo()
  guardando.value = true
  const r = await crearCodigo(api(), { codigo, nombreCreadora })
  guardando.value = false
  if (!r.ok) {
    errores.value = { codigo: r.errores?.codigo?.[0], nombreCreadora: r.errores?.nombreCreadora?.[0] }
    const conCampo = r.estado === 400 || r.estado === 409
    // Sin respuesta o 5xx no se sabe si se creó: repetir daría «ya existe», no un duplicado.
    falloAlta.value = conCampo ? { mensaje: r.estado === 409 ? (r.detalle ?? 'Ese código ya existe.') : 'Revisa los campos indicados.' } : describir(r, 'crear el código')
    return enfocarFallo()
  }
  creado.value = r.data.codigo
  valores.value = { codigo: '', nombreCreadora: '' }
  await cargar(1)
}
const boton = 'min-h-11 rounded border border-borde px-4 py-2 text-texto hover:border-texto-secundario aria-disabled:opacity-60'
</script>

<template>
  <main class="mx-auto max-w-3xl px-4 py-8 text-texto sm:px-6">
    <h1
      ref="titulo"
      tabindex="-1"
      class="mb-6 text-3xl"
    >
      Códigos de creadora
    </h1>
    <h2 class="mb-2 text-2xl">
      Nuevo código
    </h2>
    <form
      ref="formulario"
      novalidate
      class="mb-8 flex flex-col gap-4"
      @submit.prevent="guardar"
    >
      <div
        v-if="falloAlta"
        ref="aviso"
        data-fallo-alta
        role="alert"
        tabindex="-1"
        class="rounded border border-error p-3"
      >
        <p><span aria-hidden="true">⚠ </span>{{ falloAlta.mensaje }}</p>
        <RouterLink
          v-if="falloAlta.acceso"
          :to="{ name: 'acceso', query: { destino: '/admin/creadoras' } }"
        >
          Iniciar sesión
        </RouterLink>
      </div>
      <div
        v-for="c in campos"
        :key="c.campo"
      >
        <label
          :for="`alta-${c.campo}`"
          class="mb-1 block"
        >{{ c.etiqueta }}</label>
        <input
          :id="`alta-${c.campo}`"
          v-model="valores[c.campo]"
          :name="c.campo"
          :maxlength="c.max"
          autocomplete="off"
          :aria-invalid="errores[c.campo] ? 'true' : undefined"
          :aria-describedby="errores[c.campo] ? `alta-${c.campo}-error` : undefined"
          class="min-h-11 w-full rounded border border-borde bg-tarjeta px-3 text-texto"
          @input="errores[c.campo] = undefined"
        >
        <p
          v-if="errores[c.campo]"
          :id="`alta-${c.campo}-error`"
          class="mt-1"
        >
          <span aria-hidden="true">⚠ </span>{{ errores[c.campo] }}
        </p>
      </div>
      <button
        type="submit"
        :aria-disabled="guardando"
        class="min-h-11 self-start rounded bg-primario px-4 py-2 font-semibold text-sobre-primario hover:bg-primario-hover"
      >
        Crear código
      </button>
      <p
        role="status"
        data-estado-alta
        class="min-h-6"
      >
        {{ guardando ? 'Creando el código…' : creado ? `Código ${creado} creado.` : '' }}
      </p>
    </form>

    <h2 class="mb-2 text-2xl">
      Códigos existentes
    </h2>
    <p
      role="status"
      class="min-h-6 text-sm text-texto-secundario"
    >
      {{ cargando ? 'Cargando códigos…' : '' }}
    </p>
    <div
      v-if="falloLista"
      data-fallo-lista
      role="alert"
      class="mb-4 rounded border border-error p-3"
    >
      <p><span aria-hidden="true">⚠ </span>{{ falloLista.mensaje }}</p>
      <RouterLink
        v-if="falloLista.acceso"
        :to="{ name: 'acceso', query: { destino: '/admin/creadoras' } }"
        class="mr-3"
      >
        Iniciar sesión
      </RouterLink>
      <button
        v-else
        type="button"
        data-reintentar
        :class="boton"
        @click="reintentar"
      >
        Reintentar
      </button>
    </div>
    <p v-else-if="!cargando && !codigos.length">
      Aún no hay códigos.
    </p>
    <ul
      v-if="codigos.length"
      aria-label="Códigos de creadora"
      class="flex flex-col gap-2"
    >
      <li
        v-for="c in codigos"
        :key="c.codigo"
        data-codigo
        class="rounded border border-borde bg-tarjeta p-3"
      >
        <p class="break-all font-semibold">
          {{ c.codigo }}
        </p>
        <p class="text-sm text-texto-secundario">
          {{ c.nombreCreadora }} · {{ c.activo ? 'Activo' : 'Inactivo' }} · Creado {{ formatearFecha(c.creadoUtc) }}
        </p>
      </li>
    </ul>
    <nav
      v-if="paginas > 1"
      aria-label="Páginas de códigos"
      class="mt-4 flex items-center gap-3"
    >
      <button
        type="button"
        data-anterior
        :aria-disabled="cargando || pagina === 1"
        :class="boton"
        @click="ir(pagina - 1)"
      >
        Anterior
      </button>
      <span>Página {{ pagina }} de {{ paginas }}</span>
      <button
        type="button"
        data-siguiente
        :aria-disabled="cargando || pagina === paginas"
        :class="boton"
        @click="ir(pagina + 1)"
      >
        Siguiente
      </button>
    </nav>
  </main>
</template>
