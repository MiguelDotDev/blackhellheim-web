<script setup lang="ts">
import { computed, nextTick, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { crearClienteApi, type components } from '@/compartido/api'
import { describirFalloConsulta, formatearFecha, listarPedidos, numeroCorto } from '@/entidades/pedido'
import { useSesion } from '@/entidades/sesion'
import EstadoDeFila from './EstadoDeFila.vue'

const TAMANO = 10
const ruta = useRoute()
const enrutador = useRouter()
const sesion = useSesion()
/** Cualquier valor que no sea un entero positivo razonable es la página 1. */
const pagina = computed(() => (typeof ruta.query.pagina === 'string' && /^[1-9]\d{0,6}$/.test(ruta.query.pagina) ? Number(ruta.query.pagina) : 1))
const datos = shallowRef<components['schemas']['PaginaPedidosDto']>()
const error = ref('')
const cargando = ref(false)
const titulo = useTemplateRef('titulo')
const encabezado = useTemplateRef('encabezado')
/** Las respuestas de consultas anteriores se ignoran. */
let version = 0

const ultima = (d: { total: number | string; tamano: number | string }) => Math.max(1, Math.ceil(Number(d.total) / Number(d.tamano)))
const enPagina = (n: number) => ({ name: 'pedidos', query: n > 1 ? { pagina: String(n) } : {} })

async function consultar() {
  const mia = ++version
  const pedida = pagina.value
  error.value = ''
  cargando.value = true
  const r = await listarPedidos(crearClienteApi(undefined, { obtenerToken: () => sesion.token, renovar: sesion.renovar }), pedida, TAMANO)
  if (mia !== version) return
  // Fuera de rango: la API responde vacío con el total real; se va a la última página que existe.
  if (r.ok && !r.data.elementos.length && pedida > ultima(r.data)) return void (await enrutador.replace(enPagina(ultima(r.data))))
  cargando.value = false
  // Si falla, se conserva lo ya mostrado (con su propio número de página).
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

watch([pagina, () => sesion.activa], (_, antes) => {
  if (ruta.name !== 'pedidos') return
  // Otra sesión no hereda la lista.
  if (antes[1] !== undefined && antes[1] !== sesion.activa) datos.value = undefined
  if (sesion.activa) void consultar()
}, { immediate: true })
onMounted(() => titulo.value?.focus())

const anuncio = computed(() => {
  if (cargando.value) return 'Consultando tus pedidos…'
  if (error.value || !datos.value) return ''
  return Number(datos.value.total) ? `Pedidos en total: ${datos.value.total}. Página ${datos.value.pagina} de ${ultima(datos.value)}.` : 'Todavía no tienes pedidos.'
})
</script>

<template>
  <main class="mx-auto max-w-3xl px-4 py-8 text-texto sm:px-6">
    <h1
      ref="titulo"
      tabindex="-1"
      class="mb-4 text-3xl"
    >
      Mis pedidos
    </h1>
    <p
      role="status"
      class="mb-4 min-h-6 text-sm text-texto-secundario"
    >
      {{ anuncio }}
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
    <template v-if="datos">
      <p v-if="!Number(datos.total)">
        Todavía no tienes pedidos. <RouterLink :to="{ name: 'catalogo' }">
          Ver el catálogo
        </RouterLink>
      </p>
      <template v-else>
        <h2
          ref="encabezado"
          tabindex="-1"
          class="mb-2 text-xl"
        >
          Página {{ datos.pagina }} de {{ ultima(datos) }}
        </h2>
        <p v-if="!datos.elementos.length">
          Esta página no tiene pedidos.
        </p>
        <ul
          v-else
          :aria-busy="cargando"
          class="divide-y divide-borde"
        >
          <li
            v-for="p in datos.elementos"
            :key="p.id"
            class="py-3"
          >
            <RouterLink
              :to="{ name: 'pedido', params: { id: p.id } }"
              class="inline-flex min-h-11 items-center"
            >
              Pedido {{ numeroCorto(p.id) }} del {{ formatearFecha(p.creadoUtc) }}
            </RouterLink>
            <EstadoDeFila :resumen="p" />
            <p class="break-all text-sm text-texto-secundario">
              {{ p.piezas }} {{ Number(p.piezas) === 1 ? 'pieza' : 'piezas' }} · Líneas: {{ p.lineas }} · Número completo: {{ p.id }}
            </p>
          </li>
        </ul>
        <p class="mt-2 text-sm text-texto-secundario">
          Fechas en hora del centro de México.
        </p>
      </template>
      <nav
        v-if="Number(datos.total) && (Number(datos.pagina) > 1 || ultima(datos) > 1)"
        aria-label="Paginación"
        class="mt-6 flex items-center justify-center gap-4"
      >
        <RouterLink
          v-if="Number(datos.pagina) > 1"
          :to="enPagina(Number(datos.pagina) - 1)"
          rel="prev"
          class="inline-flex min-h-11 items-center"
        >
          Anterior
        </RouterLink>
        <RouterLink
          v-if="Number(datos.pagina) < ultima(datos)"
          :to="enPagina(Number(datos.pagina) + 1)"
          rel="next"
          class="inline-flex min-h-11 items-center"
        >
          Siguiente
        </RouterLink>
      </nav>
    </template>
  </main>
</template>
