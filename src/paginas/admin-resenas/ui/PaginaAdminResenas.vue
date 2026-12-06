<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef } from 'vue'
import { RouterLink } from 'vue-router'
import { crearClienteApi } from '@/compartido/api'
import { formatearFecha } from '@/compartido/lib'
import { describirFalloAdmin } from '@/entidades/pedido'
import { useSesion } from '@/entidades/sesion'
import { listarResenasAdmin, moderarResena, TAMANO, type PaginaResenasAdmin } from '../api/resenas'

const sesion = useSesion()
const api = () => crearClienteApi(undefined, { obtenerToken: () => sesion.token, renovar: sesion.renovar })
const sinRed = ref(!navigator.onLine)
/** '' = todas. */
const filtro = ref<'' | 'true' | 'false'>('')
const datos = shallowRef<PaginaResenasAdmin>()
const pagina = ref(1)
const paginas = computed(() => Math.max(1, Math.ceil((datos.value?.total ?? 0) / TAMANO)))
const cargando = ref(true)
const fallo = shallowRef<{ mensaje: string; acceso: boolean }>()
const moderando = ref('')
const aviso = ref('')
const titulo = useTemplateRef('titulo')
const describir = (r: { estado: number; espera?: number }) => ({ mensaje: describirFalloAdmin(r), acceso: r.estado === 401 })
/** Las respuestas de consultas anteriores se ignoran. */
let version = 0

async function cargar(cual = pagina.value) {
  const mia = ++version
  cargando.value = true
  fallo.value = undefined
  const r = await listarResenasAdmin(api(), cual, filtro.value ? filtro.value === 'true' : undefined)
  if (mia !== version) return
  cargando.value = false
  if (!r.ok) {
    datos.value = undefined
    return void (fallo.value = describir(r))
  }
  const ultima = Math.max(1, Math.ceil(r.data.total / TAMANO))
  if (cual > ultima) return cargar(ultima)
  datos.value = r.data
  pagina.value = cual
}
function filtrar() {
  datos.value = undefined
  aviso.value = ''
  void cargar(1)
}
function ir(cual: number) {
  if (!cargando.value && !sinRed.value && cual >= 1 && cual <= paginas.value) void cargar(cual)
}
function reintentar() {
  titulo.value?.focus() // el botón desaparece al consultar
  void cargar()
}
async function moderar(id: string, ocultar: boolean) {
  if (moderando.value || sinRed.value) return
  moderando.value = id
  aviso.value = ''
  const r = await moderarResena(api(), id, ocultar)
  moderando.value = ''
  if (!r.ok && r.estado !== 404) return void (fallo.value = describir(r))
  aviso.value = !r.ok ? 'Esa reseña ya no existe.' : ocultar ? 'Reseña oculta.' : 'Reseña visible de nuevo.'
  // La fila puede salir del filtro y el botón desaparecer: el foco no debe caer en `body`.
  titulo.value?.focus()
  await cargar()
}

const perderRed = () => (sinRed.value = true)
function volverRed() {
  sinRed.value = false
  void cargar()
}
window.addEventListener('offline', perderRed)
window.addEventListener('online', volverRed)
onBeforeUnmount(() => {
  window.removeEventListener('offline', perderRed)
  window.removeEventListener('online', volverRed)
})
onMounted(() => cargar())
const boton = 'min-h-11 rounded border border-borde px-4 py-2 text-texto hover:border-texto-secundario disabled:opacity-60 aria-disabled:opacity-60'
</script>

<template>
  <main class="mx-auto max-w-3xl px-4 py-8 text-texto sm:px-6">
    <h1
      ref="titulo"
      tabindex="-1"
      class="mb-6 text-3xl"
    >
      Moderar reseñas
    </h1>
    <label
      for="filtro-resenas"
      class="mb-1 block"
    >Mostrar</label>
    <select
      id="filtro-resenas"
      v-model="filtro"
      :disabled="sinRed"
      class="min-h-11 rounded border border-borde bg-tarjeta px-3 text-texto disabled:opacity-60"
      @change="filtrar"
    >
      <option value="">
        Todas
      </option>
      <option value="true">
        Solo ocultas
      </option>
      <option value="false">
        Solo visibles
      </option>
    </select>
    <p
      v-if="sinRed"
      class="mt-3 rounded border border-aviso p-3"
    >
      <span aria-hidden="true">⚠ </span>Sin conexión: no se puede moderar.
    </p>
    <p
      role="status"
      class="min-h-6"
    >
      {{ cargando ? 'Cargando reseñas…' : aviso }}
    </p>
    <div
      v-if="fallo"
      role="alert"
      class="mb-4 rounded border border-error p-3"
    >
      <p><span aria-hidden="true">⚠ </span>{{ fallo.mensaje }}</p>
      <RouterLink
        v-if="fallo.acceso"
        :to="{ name: 'acceso', query: { destino: '/admin/resenas' } }"
      >
        Iniciar sesión
      </RouterLink>
      <button
        v-else
        type="button"
        :disabled="sinRed"
        :class="boton"
        @click="reintentar"
      >
        Reintentar
      </button>
    </div>
    <p v-else-if="!cargando && !datos?.elementos.length">
      No hay reseñas con este filtro.
    </p>
    <ul
      v-if="datos?.elementos.length"
      aria-label="Reseñas"
      class="flex flex-col gap-2"
    >
      <li
        v-for="r in datos.elementos"
        :key="r.id"
        data-resena
        class="rounded border border-borde bg-tarjeta p-3"
      >
        <p class="break-words font-semibold">
          <RouterLink
            :to="{ name: 'detalle-producto', params: { slug: r.disenoSlug } }"
            class="inline-flex min-h-11 items-center"
          >
            {{ r.disenoNombre }}
          </RouterLink>
        </p>
        <p class="break-words text-sm text-texto-secundario">
          {{ r.autora }} · {{ r.estrellas }} de 5 estrellas · {{ formatearFecha(r.creadaUtc) }} · {{ r.oculta ? 'Oculta' : 'Visible' }}
        </p>
        <p
          v-if="r.comentario"
          class="whitespace-pre-line break-words"
        >
          {{ r.comentario }}
        </p>
        <button
          type="button"
          data-moderar
          :disabled="sinRed || cargando || moderando !== ''"
          :aria-label="`${r.oculta ? 'Mostrar' : 'Ocultar'} la reseña de ${r.autora} sobre ${r.disenoNombre}`"
          :class="['mt-2', boton]"
          @click="moderar(r.id, !r.oculta)"
        >
          {{ r.oculta ? 'Mostrar' : 'Ocultar' }}
        </button>
      </li>
    </ul>
    <nav
      v-if="paginas > 1"
      aria-label="Páginas de reseñas"
      class="mt-4 flex items-center gap-3"
    >
      <button
        type="button"
        data-anterior
        :aria-disabled="sinRed || cargando || pagina === 1"
        :class="boton"
        @click="ir(pagina - 1)"
      >
        Anterior
      </button>
      <span>Página {{ pagina }} de {{ paginas }}</span>
      <button
        type="button"
        data-siguiente
        :aria-disabled="sinRed || cargando || pagina === paginas"
        :class="boton"
        @click="ir(pagina + 1)"
      >
        Siguiente
      </button>
    </nav>
  </main>
</template>
