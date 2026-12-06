<script setup lang="ts">
import { computed, nextTick, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { describirFalloConsulta, formatearFecha } from '@/entidades/pedido'
import { useSesion } from '@/entidades/sesion'
import { leerNotificacion, leerTodasLasNotificaciones, listarNotificaciones, useNotificaciones, type Notificacion, type PaginaNotificaciones } from '@/funcionalidades/notificaciones'

const TAMANO = 20
const ruta = useRoute()
const enrutador = useRouter()
const sesion = useSesion()
const bandeja = useNotificaciones()
/** Cualquier valor que no sea un entero positivo razonable es la página 1. */
const pagina = computed(() => (typeof ruta.query.pagina === 'string' && /^[1-9]\d{0,6}$/.test(ruta.query.pagina) ? Number(ruta.query.pagina) : 1))
const datos = shallowRef<PaginaNotificaciones>()
const error = ref('')
const errorMarcar = ref('')
const cargando = ref(false)
const titulo = useTemplateRef('titulo')
const encabezado = useTemplateRef('encabezado')
const lista = useTemplateRef('lista')
/** Las respuestas de consultas anteriores se ignoran. */
let version = 0

const ultima = (d: { total: number; tamano: number }) => Math.max(1, Math.ceil(d.total / d.tamano))
const enPagina = (n: number) => ({ name: 'notificaciones', query: n > 1 ? { pagina: String(n) } : {} })

async function consultar() {
  const mia = ++version
  const pedida = pagina.value
  error.value = ''
  cargando.value = true
  const r = await listarNotificaciones(sesion, pedida, TAMANO)
  if (mia !== version) return
  // Fuera de rango: la API responde vacío con el total real; se va a la última página que existe.
  if (r.ok && !r.data.elementos.length && pedida > ultima(r.data)) return void (await enrutador.replace(enPagina(ultima(r.data))))
  cargando.value = false
  // Si falla, se conserva lo ya mostrado.
  if (!r.ok) return void (error.value = describirFalloConsulta(r.estado))
  const habiaLista = !!datos.value
  datos.value = r.data
  await nextTick()
  // Al cambiar de página la lectura sigue donde empieza la lista nueva, no en `body`.
  if (habiaLista) encabezado.value?.focus()
}

async function reintentar() {
  titulo.value?.focus()
  await consultar()
}

/** Refleja en la lista lo que el servidor ya aceptó y vuelve a pedir el contador de la campana. */
function marcarLocal(ids: ReadonlySet<string> | 'todas') {
  const d = datos.value
  if (!d) return
  const ahora = new Date().toISOString()
  const antes = d.elementos.filter((n) => !n.leidaUtc && (ids === 'todas' || ids.has(n.id))).length
  datos.value = {
    ...d,
    noLeidas: ids === 'todas' ? 0 : Math.max(0, d.noLeidas - antes),
    elementos: d.elementos.map((n) => (!n.leidaUtc && (ids === 'todas' || ids.has(n.id)) ? { ...n, leidaUtc: ahora } : n)),
  }
  void bandeja.refrescar(true)
}

async function marcarUna(n: Notificacion) {
  errorMarcar.value = ''
  const r = await leerNotificacion(sesion, n.id)
  if (!r.ok) return void (errorMarcar.value = 'No pudimos marcar el aviso como leído. Inténtalo de nuevo.')
  marcarLocal(new Set([n.id]))
  await nextTick()
  // El botón desaparece: el foco se queda en el aviso, no se pierde en `body`.
  lista.value?.querySelector<HTMLElement>(`[data-aviso="${n.id}"] h3`)?.focus()
}

async function marcarTodas() {
  errorMarcar.value = ''
  const r = await leerTodasLasNotificaciones(sesion)
  if (!r.ok) return void (errorMarcar.value = 'No pudimos marcar los avisos como leídos. Inténtalo de nuevo.')
  marcarLocal('todas')
  await nextTick()
  titulo.value?.focus()
}

/** Abrir el pedido marca el aviso; la navegación no espera a la respuesta. */
function alAbrir(n: Notificacion) {
  if (n.leidaUtc || bandeja.sinRed) return
  void leerNotificacion(sesion, n.id).then((r) => void (r.ok && bandeja.refrescar(true)))
}

watch([pagina, () => sesion.activa], (_, antes) => {
  if (ruta.name !== 'notificaciones') return
  // Otra sesión no hereda la lista.
  if (antes[1] !== undefined && antes[1] !== sesion.activa) datos.value = undefined
  if (sesion.activa) void consultar()
}, { immediate: true })
onMounted(() => titulo.value?.focus())

const anuncio = computed(() => {
  if (cargando.value) return 'Consultando tus notificaciones…'
  const d = datos.value
  if (error.value || !d) return ''
  if (!d.total) return 'Todavía no tienes notificaciones.'
  return `${d.noLeidas ? `Tienes ${d.noLeidas} sin leer` : 'No tienes avisos sin leer'} de ${d.total} ${d.total === 1 ? 'aviso' : 'avisos'}. Página ${d.pagina} de ${ultima(d)}.`
})
</script>

<template>
  <main class="mx-auto max-w-3xl px-4 py-8 text-texto sm:px-6">
    <h1
      ref="titulo"
      tabindex="-1"
      class="mb-4 text-3xl"
    >
      Notificaciones
    </h1>
    <p
      role="status"
      class="mb-4 min-h-6 text-sm text-texto-secundario"
    >
      {{ anuncio }}
    </p>
    <p
      v-if="bandeja.sinRed"
      class="mb-4 text-sm text-aviso"
    >
      <span aria-hidden="true">⚠ </span>Sin conexión: no puedes marcar avisos como leídos hasta que vuelva la red.
    </p>
    <div
      v-if="error"
      role="alert"
      class="mb-4 rounded border border-error p-3"
    >
      <p><span aria-hidden="true">⚠ </span>No pudimos cargar la página {{ pagina }}. {{ error }}</p>
      <button
        type="button"
        data-reintentar
        class="mt-2 min-h-11 rounded border border-borde px-3 py-1"
        @click="reintentar"
      >
        Reintentar
      </button>
    </div>
    <p
      v-if="errorMarcar"
      role="alert"
      class="mb-4 rounded border border-error p-3"
    >
      <span aria-hidden="true">⚠ </span>{{ errorMarcar }}
    </p>
    <template v-if="datos">
      <p v-if="!datos.total">
        Todavía no tienes notificaciones. <RouterLink :to="{ name: 'catalogo' }">
          Ver el catálogo
        </RouterLink>
      </p>
      <template v-else>
        <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2
            ref="encabezado"
            tabindex="-1"
            class="text-xl"
          >
            Página {{ datos.pagina }} de {{ ultima(datos) }}
          </h2>
          <button
            v-if="datos.noLeidas"
            type="button"
            :disabled="bandeja.sinRed"
            class="min-h-11 rounded border border-borde px-3 py-1 disabled:opacity-60"
            @click="marcarTodas"
          >
            Marcar todas como leídas
          </button>
        </div>
        <ul
          ref="lista"
          :aria-busy="cargando"
          class="divide-y divide-borde"
        >
          <li
            v-for="n in datos.elementos"
            :key="n.id"
            :data-aviso="n.id"
            class="py-3"
          >
            <h3
              tabindex="-1"
              class="break-words text-base"
              :class="n.leidaUtc ? 'font-normal' : 'font-bold'"
            >
              <span
                v-if="!n.leidaUtc"
                class="mr-2 rounded-full bg-primario px-2 text-sm text-sobre-primario"
              >Sin leer</span>{{ n.titulo }}
            </h3>
            <p class="break-words">
              {{ n.texto }}
            </p>
            <p class="text-sm text-texto-secundario">
              {{ formatearFecha(n.creadaUtc) }}
            </p>
            <div class="flex flex-wrap gap-x-4">
              <RouterLink
                v-if="n.pedidoId"
                :to="{ name: 'pedido', params: { id: n.pedidoId } }"
                class="inline-flex min-h-11 items-center"
                @click="alAbrir(n)"
              >
                Ver pedido
              </RouterLink>
              <button
                v-if="!n.leidaUtc"
                type="button"
                :disabled="bandeja.sinRed"
                class="min-h-11 rounded border border-borde px-3 py-1 disabled:opacity-60"
                @click="marcarUna(n)"
              >
                Marcar como leída
              </button>
            </div>
          </li>
        </ul>
        <p class="mt-2 text-sm text-texto-secundario">
          Fechas en hora del centro de México.
        </p>
      </template>
      <nav
        v-if="datos.total && (datos.pagina > 1 || ultima(datos) > 1)"
        aria-label="Paginación"
        class="mt-6 flex items-center justify-center gap-4"
      >
        <RouterLink
          v-if="datos.pagina > 1"
          :to="enPagina(datos.pagina - 1)"
          rel="prev"
          class="inline-flex min-h-11 items-center"
        >
          Anterior
        </RouterLink>
        <RouterLink
          v-if="datos.pagina < ultima(datos)"
          :to="enPagina(datos.pagina + 1)"
          rel="next"
          class="inline-flex min-h-11 items-center"
        >
          Siguiente
        </RouterLink>
      </nav>
    </template>
  </main>
</template>
