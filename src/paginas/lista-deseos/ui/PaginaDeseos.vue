<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { formatearPrecio, ImagenProducto } from '@/entidades/producto'
import { useSesion } from '@/entidades/sesion'
import { listarDeseos, useDeseos, type PaginaDeseos } from '@/funcionalidades/lista-deseos'

const TAMANO = 12
const ruta = useRoute()
const enrutador = useRouter()
const sesion = useSesion()
const deseos = useDeseos()
const pagina = computed(() => (typeof ruta.query.pagina === 'string' && /^[1-9]\d{0,6}$/.test(ruta.query.pagina) ? Number(ruta.query.pagina) : 1))
const datos = shallowRef<PaginaDeseos>()
const error = ref('')
const aviso = ref('')
const cargando = ref(false)
const titulo = useTemplateRef('titulo')
let version = 0

const ultima = (d: PaginaDeseos) => Math.max(1, Math.ceil(d.total / TAMANO))
const enPagina = (n: number) => ({ name: 'deseos', query: n > 1 ? { pagina: String(n) } : {} })

/** La lista solo vive en memoria: sin red no hay copia que enseñar. */
async function consultar() {
  const mia = ++version
  error.value = ''
  cargando.value = true
  const r = await listarDeseos(sesion, pagina.value, TAMANO)
  if (mia !== version) return
  if (r.ok && !r.data.elementos.length && pagina.value > ultima(r.data)) return void (await enrutador.replace(enPagina(ultima(r.data))))
  cargando.value = false
  if (r.ok) datos.value = r.data
  else error.value = r.estado === 0 ? 'Tu lista de deseos necesita conexión.' : 'No pudimos cargar tu lista de deseos.'
}

function reintentar() {
  titulo.value?.focus() // el botón desaparece al consultar
  void consultar()
}

async function quitar(slug: string) {
  const antes = datos.value
  if (!antes) return
  aviso.value = ''
  datos.value = { ...antes, elementos: antes.elementos.filter((d) => d.slug !== slug), total: antes.total - 1 }
  titulo.value?.focus() // el botón desaparece con su fila
  const fallo = await deseos.cambiar(slug, false)
  if (fallo) aviso.value = fallo
  // Haya salido bien o no, la verdad es la del servidor (y la página se rellena).
  if (!fallo) await consultar()
  else datos.value = antes
}

watch([pagina, () => sesion.activa], () => {
  if (ruta.name !== 'deseos') return
  if (!sesion.activa) return void (datos.value = undefined)
  datos.value = undefined
  aviso.value = ''
  void consultar()
}, { immediate: true })

function alVolverLaRed() {
  if (sesion.activa) void consultar()
}
window.addEventListener('online', alVolverLaRed)
onBeforeUnmount(() => window.removeEventListener('online', alVolverLaRed))
onMounted(() => {
  titulo.value?.focus()
  void deseos.cargar()
})

const anuncio = computed(() => {
  if (cargando.value) return 'Consultando tu lista de deseos…'
  return datos.value && !error.value ? `Playeras en tu lista: ${datos.value.total}.` : ''
})
</script>

<template>
  <main class="mx-auto max-w-5xl px-4 py-8 text-texto sm:px-6">
    <h1
      ref="titulo"
      tabindex="-1"
      class="mb-4 text-3xl"
    >
      Lista de deseos
    </h1>
    <p
      role="status"
      class="mb-4 min-h-6 text-sm text-texto-secundario"
    >
      {{ anuncio }}
    </p>
    <div
      v-if="error || aviso"
      role="alert"
      class="mb-4 rounded border border-error p-3"
    >
      <p><span aria-hidden="true">⚠ </span>{{ error || aviso }}</p>
      <button
        v-if="error"
        type="button"
        data-reintentar
        class="mt-2 min-h-11 rounded border border-borde px-3 py-1"
        @click="reintentar"
      >
        Reintentar
      </button>
    </div>
    <template v-if="datos">
      <p v-if="!datos.total">
        Tu lista de deseos está vacía. <RouterLink :to="{ name: 'catalogo' }">
          Ver el catálogo
        </RouterLink>
      </p>
      <ul
        v-else
        :aria-busy="cargando"
        class="grid grid-cols-2 gap-4 sm:grid-cols-3"
      >
        <li
          v-for="d in datos.elementos"
          :key="d.slug"
          class="flex flex-col gap-2 rounded border border-borde bg-tarjeta p-3"
        >
          <RouterLink
            :to="{ name: 'detalle-producto', params: { slug: d.slug } }"
            class="flex flex-1 flex-col gap-2 text-texto"
          >
            <ImagenProducto
              :src="d.imagenUrl"
              :alt="d.nombre"
              diferida
            />
            <span class="font-semibold">{{ d.nombre }}</span>
            <span v-if="d.precioDesdeMxn !== null">Desde {{ formatearPrecio(d.precioDesdeMxn) }}</span>
            <span v-else>{{ formatearPrecio(null) }}</span>
          </RouterLink>
          <button
            type="button"
            :aria-label="`Quitar ${d.nombre} de la lista de deseos`"
            :disabled="deseos.sinRed"
            class="min-h-11 rounded border border-borde px-3 py-1 disabled:cursor-not-allowed disabled:text-texto-secundario"
            @click="quitar(d.slug)"
          >
            Quitar
          </button>
        </li>
      </ul>
      <nav
        v-if="pagina > 1 || ultima(datos) > 1"
        aria-label="Paginación"
        class="mt-6 flex items-center justify-center gap-4"
      >
        <RouterLink
          v-if="pagina > 1"
          :to="enPagina(pagina - 1)"
          rel="prev"
          class="inline-flex min-h-11 items-center"
        >
          Anterior
        </RouterLink>
        <span>Página {{ pagina }} de {{ ultima(datos) }}</span>
        <RouterLink
          v-if="pagina < ultima(datos)"
          :to="enPagina(pagina + 1)"
          rel="next"
          class="inline-flex min-h-11 items-center"
        >
          Siguiente
        </RouterLink>
      </nav>
    </template>
  </main>
</template>
