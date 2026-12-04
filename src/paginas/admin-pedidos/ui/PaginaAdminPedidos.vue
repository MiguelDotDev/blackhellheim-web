<script setup lang="ts">
import { computed, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { crearClienteApi, type components, type Resultado } from '@/compartido/api'
import { describirFalloAdmin, ETIQUETAS_ESTADO, etiquetaEstado, formatearFecha, listarPedidosAdmin, numeroCorto, type EstadoPedido } from '@/entidades/pedido'
import { formatearPrecio } from '@/entidades/producto'
import { useSesion } from '@/entidades/sesion'
import { FORMATO_CODIGO, normalizarCodigo } from '@/funcionalidades/codigo-creadora'

const TAMANO = 10
const ruta = useRoute()
const enrutador = useRouter()
const sesion = useSesion()
const texto = (v: unknown) => (typeof v === 'string' ? v : '')
/** Los filtros y la página viven en la dirección; lo que no se reconoce se ignora. */
const filtros = computed(() => {
  const { estado, codigo, soloCompras, pagina } = ruta.query
  return {
    pagina: /^[1-9]\d{0,6}$/.test(texto(pagina)) ? Number(pagina) : 1,
    estado: Object.hasOwn(ETIQUETAS_ESTADO, texto(estado)) ? (estado as EstadoPedido) : undefined,
    codigo: texto(codigo).trim(),
    soloCompras: soloCompras === 'true',
  }
})
const consultaDe = (f: { pagina?: number; estado?: string; codigo?: string; soloCompras?: boolean }) => ({
  name: 'admin-pedidos',
  query: {
    ...(f.estado && { estado: f.estado }),
    ...(f.codigo && { codigo: f.codigo }),
    ...(f.soloCompras && { soloCompras: 'true' }),
    ...(f.pagina && f.pagina > 1 && { pagina: String(f.pagina) }),
  },
})

const borrador = ref({ estado: '', codigo: '', soloCompras: false })
const datos = shallowRef<components['schemas']['PaginaPedidosAdminDto']>()
const fallo = shallowRef<Extract<Resultado<unknown>, { ok: false }>>()
const errorCodigo = ref('')
const cargando = ref(false)
const titulo = useTemplateRef('titulo')
const resultados = useTemplateRef('resultados')
const campoCodigo = useTemplateRef('campoCodigo')
/** Las respuestas de consultas anteriores se ignoran. */
let version = 0
const ultima = (d: { total: number; tamano: number }) => Math.max(1, Math.ceil(d.total / d.tamano))

async function consultar() {
  const mia = ++version
  const f = filtros.value
  // Nunca se muestra una lista bajo filtros o página que no son los suyos.
  datos.value = undefined
  fallo.value = undefined
  errorCodigo.value = ''
  cargando.value = false
  if (!sesion.activa) return void (fallo.value = { ok: false, estado: 401 })
  const codigo = f.codigo ? normalizarCodigo(f.codigo) : undefined
  if (f.codigo && !codigo) return void (errorCodigo.value = FORMATO_CODIGO)
  cargando.value = true
  const r = await listarPedidosAdmin(crearClienteApi(undefined, { obtenerToken: () => sesion.token, renovar: sesion.renovar }),
    { pagina: f.pagina, tamano: TAMANO, estado: f.estado, codigo: codigo ?? undefined, soloCompras: f.soloCompras || undefined })
  if (mia !== version) return
  if (r.ok && !r.data.elementos.length && f.pagina > ultima(r.data)) return void (await enrutador.replace(consultaDe({ ...f, pagina: ultima(r.data) })))
  cargando.value = false
  if (r.ok) datos.value = r.data
  else {
    fallo.value = r
    errorCodigo.value = r.errores?.codigo?.[0] ?? ''
  }
}

function filtrar() {
  const b = borrador.value
  const codigo = b.codigo.trim()
  if (codigo && !normalizarCodigo(codigo)) {
    errorCodigo.value = FORMATO_CODIGO
    return campoCodigo.value?.focus()
  }
  const destino = consultaDe({ ...b, codigo: codigo ? (normalizarCodigo(codigo) as string) : '' })
  if (enrutador.resolve(destino).fullPath !== ruta.fullPath) return void enrutador.push(destino)
  resultados.value?.focus()
  void consultar()
}
function reintentar() {
  resultados.value?.focus()
  void consultar()
}

watch([() => ruta.fullPath, () => sesion.activa], (_, antes) => {
  if (ruta.name !== 'admin-pedidos') return
  const f = filtros.value
  borrador.value = { estado: f.estado ?? '', codigo: f.codigo, soloCompras: f.soloCompras }
  // Al cambiar de página o de filtro, la lectura sigue en los resultados.
  if (antes[0] !== undefined) resultados.value?.focus()
  void consultar()
}, { immediate: true })
onMounted(() => titulo.value?.focus())

const anuncio = computed(() => {
  if (cargando.value) return 'Consultando pedidos…'
  const d = datos.value
  if (!d) return ''
  return d.total ? `Pedidos que coinciden: ${d.total}. Página ${d.pagina} de ${ultima(d)}.` : 'Ningún pedido coincide.'
})
const hayFiltros = computed(() => !!(filtros.value.estado || filtros.value.codigo || filtros.value.soloCompras))
const control = 'min-h-11 rounded border border-borde bg-tarjeta px-3 text-texto'
const enlace = 'inline-flex min-h-11 items-center'
</script>

<template>
  <main class="mx-auto max-w-5xl px-4 py-8 text-texto sm:px-6">
    <h1
      ref="titulo"
      tabindex="-1"
      class="mb-4 text-3xl"
    >
      Administrar pedidos
    </h1>
    <form
      novalidate
      aria-label="Filtros"
      class="mb-6 flex flex-wrap items-end gap-4"
      @submit.prevent="filtrar"
    >
      <label class="flex flex-col gap-1">Estado
        <select
          v-model="borrador.estado"
          name="estado"
          :class="control"
        >
          <option value="">Todos</option>
          <option
            v-for="(etiqueta, valor) in ETIQUETAS_ESTADO"
            :key="valor"
            :value="valor"
          >{{ etiqueta }}</option>
        </select>
      </label>
      <label class="flex flex-col gap-1">Código de creadora
        <input
          ref="campoCodigo"
          v-model="borrador.codigo"
          name="codigo"
          autocomplete="off"
          maxlength="40"
          :aria-invalid="errorCodigo ? 'true' : undefined"
          :aria-describedby="errorCodigo ? 'filtro-codigo-error' : undefined"
          :class="control"
          @input="errorCodigo = ''"
        >
      </label>
      <label class="flex min-h-11 items-center gap-2">
        <input
          v-model="borrador.soloCompras"
          name="soloCompras"
          type="checkbox"
        >
        Solo compras (pagados, en producción, enviados o entregados)
      </label>
      <button
        type="submit"
        :class="control"
      >
        Filtrar
      </button>
    </form>
    <p
      v-if="errorCodigo"
      id="filtro-codigo-error"
      role="alert"
      class="mb-4"
    >
      <span aria-hidden="true">⚠ </span>{{ errorCodigo }}
    </p>
    <h2
      ref="resultados"
      tabindex="-1"
      class="mb-2 text-xl"
    >
      Resultados
    </h2>
    <p
      role="status"
      class="mb-4 min-h-6 text-sm text-texto-secundario"
    >
      {{ anuncio }}
    </p>
    <div
      v-if="fallo && !errorCodigo"
      role="alert"
      class="mb-4 rounded border border-error p-3"
    >
      <p><span aria-hidden="true">⚠ </span>No pudimos cargar los pedidos. {{ describirFalloAdmin(fallo) }}</p>
      <RouterLink
        v-if="fallo.estado === 401"
        :to="{ name: 'acceso', query: { destino: ruta.fullPath } }"
        :class="enlace"
      >
        Iniciar sesión
      </RouterLink>
      <button
        v-else-if="fallo.estado !== 403"
        type="button"
        data-reintentar
        :class="['mt-2', control]"
        @click="reintentar"
      >
        Reintentar
      </button>
    </div>
    <template v-if="datos">
      <p v-if="!datos.total">
        {{ hayFiltros ? 'Ningún pedido coincide con estos filtros.' : 'Todavía no hay pedidos.' }}
      </p>
      <template v-else>
        <div
          role="region"
          aria-label="Tabla de pedidos"
          tabindex="0"
          class="relative overflow-x-auto"
        >
          <table class="w-full text-left">
            <caption class="sr-only">
              Pedidos, del más reciente al más antiguo. Página {{ datos.pagina }} de {{ ultima(datos) }}.
            </caption>
            <thead>
              <tr class="border-b border-borde">
                <th
                  v-for="c in ['Pedido', 'Creado', 'Estado', 'Piezas', 'Total', 'Código']"
                  :key="c"
                  scope="col"
                  class="p-2"
                >
                  {{ c }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="p in datos.elementos"
                :key="p.id"
                class="border-b border-borde"
              >
                <th
                  scope="row"
                  class="p-2 font-normal"
                >
                  <RouterLink
                    :to="{ name: 'admin-pedido', params: { id: p.id } }"
                    :class="enlace"
                  >
                    Pedido {{ numeroCorto(p.id) }}<span class="sr-only">, número completo {{ p.id }}</span>
                  </RouterLink>
                </th>
                <td class="p-2">
                  {{ formatearFecha(p.creadoUtc) }}
                </td>
                <td class="p-2">
                  {{ etiquetaEstado(p.estado) }}
                </td>
                <td class="p-2">
                  {{ p.piezas }}
                </td>
                <td class="p-2">
                  {{ formatearPrecio(p.totalMxn) }}
                </td>
                <td class="p-2">
                  {{ p.codigoCreadora ?? 'Sin código' }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="mt-2 text-sm text-texto-secundario">
          Fechas en hora del centro de México. Los totales incluyen el envío.
        </p>
        <nav
          v-if="ultima(datos) > 1"
          aria-label="Páginas de pedidos"
          class="mt-4 flex items-center justify-center gap-4"
        >
          <RouterLink
            v-if="datos.pagina > 1"
            :to="consultaDe({ ...filtros, pagina: datos.pagina - 1 })"
            rel="prev"
            :class="enlace"
          >
            Anterior
          </RouterLink>
          <span>Página {{ datos.pagina }} de {{ ultima(datos) }}</span>
          <RouterLink
            v-if="datos.pagina < ultima(datos)"
            :to="consultaDe({ ...filtros, pagina: datos.pagina + 1 })"
            rel="next"
            :class="enlace"
          >
            Siguiente
          </RouterLink>
        </nav>
      </template>
    </template>
  </main>
</template>
