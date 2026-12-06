<script setup lang="ts">
import { computed, nextTick, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { crearClienteApi, type Resultado } from '@/compartido/api'
import { describirFalloAdmin, etiquetaEstado, formatearFecha, numeroCorto, obtenerPedidoAdmin, type PedidoAdmin } from '@/entidades/pedido'
import { formatearPrecio } from '@/entidades/producto'
import { useSesion } from '@/entidades/sesion'
import { EntregarPedido } from '@/funcionalidades/entregar-pedido'

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const ruta = useRoute()
const sesion = useSesion()
const id = computed(() => (typeof ruta.params.id === 'string' ? ruta.params.id : ''))
// Incluye el domicilio: vive solo en este componente (ni store, ni almacenamiento, ni consola).
const pedido = shallowRef<PedidoAdmin>()
const fallo = shallowRef<Extract<Resultado<unknown>, { ok: false }>>()
const motivo = ref('')
const exito = ref('')
const cargando = ref(false)
const titulo = useTemplateRef('titulo')
const aviso = useTemplateRef('aviso')
/** Las respuestas de consultas anteriores se ignoran. */
let version = 0

async function consultar() {
  const mia = ++version
  pedido.value = undefined
  fallo.value = undefined
  cargando.value = false
  if (!UUID.test(id.value)) return void (fallo.value = { ok: false, estado: 404 })
  if (!sesion.activa) return void (fallo.value = { ok: false, estado: 401 })
  cargando.value = true
  const r = await obtenerPedidoAdmin(crearClienteApi(undefined, { obtenerToken: () => sesion.token, renovar: sesion.renovar }), id.value)
  if (mia !== version) return
  cargando.value = false
  if (r.ok) pedido.value = r.data
  else fallo.value = r
}
function reintentar() {
  titulo.value?.focus()
  motivo.value = ''
  void consultar()
}
async function entregado(nuevo: PedidoAdmin) {
  if (nuevo.id !== id.value || !sesion.activa) return
  pedido.value = nuevo
  motivo.value = ''
  exito.value = 'Pedido marcado como entregado.'
  await nextTick()
  // El botón desaparece: el foco no debe caer en `body`.
  titulo.value?.focus()
}
async function rechazado(texto: string) {
  const del = id.value
  motivo.value = texto
  await consultar()
  await nextTick()
  if (del === id.value) aviso.value?.focus()
}

watch([id, () => sesion.activa], () => {
  if (ruta.name !== 'admin-pedido') return void (pedido.value = undefined)
  motivo.value = exito.value = ''
  void consultar()
}, { immediate: true })
onMounted(() => titulo.value?.focus())

const anuncio = computed(() => {
  if (cargando.value) return 'Consultando el pedido…'
  if (!pedido.value) return ''
  return exito.value || `Estado del pedido: ${etiquetaEstado(pedido.value.estado)}.`
})
const domicilio = computed(() => {
  const d = pedido.value?.domicilio
  if (!d) return []
  return [d.destinatario, d.calle, [d.ciudad, d.estado, d.codigoPostal].filter(Boolean).join(', '), d.telefono && `Teléfono: ${d.telefono}`].filter(Boolean) as string[]
})
const datosGenerales = computed(() => {
  const p = pedido.value
  if (!p) return []
  return [
    ['Número de pedido', p.id],
    ['Estado', etiquetaEstado(p.estado)],
    ['Identificador de la clienta', p.clienteId],
    ['Código de creadora', p.codigoCreadora ?? 'Sin código'],
    ['Creado', formatearFecha(p.creadoUtc)],
    ['Pagado', p.pagadoUtc ? formatearFecha(p.pagadoUtc) : 'Sin pago registrado'],
    ['Última actualización', formatearFecha(p.actualizadoUtc)],
    ['Piezas', String(p.piezas)],
  ]
})
const boton = 'min-h-11 rounded border border-borde px-3 py-1'
</script>

<template>
  <main class="mx-auto max-w-3xl px-4 py-8 text-texto sm:px-6">
    <h1
      ref="titulo"
      tabindex="-1"
      class="mb-4 text-3xl"
    >
      Pedido {{ UUID.test(id) ? numeroCorto(id) : '' }}
    </h1>
    <p
      role="status"
      class="mb-4 min-h-6"
    >
      {{ anuncio }}
    </p>
    <div
      v-if="motivo"
      ref="aviso"
      data-motivo
      role="alert"
      tabindex="-1"
      class="mb-4 rounded border border-error p-3"
    >
      <p><span aria-hidden="true">⚠ </span>{{ motivo }}</p>
    </div>
    <div
      v-if="fallo"
      data-fallo
      role="alert"
      class="mb-4 rounded border border-error p-3"
    >
      <p><span aria-hidden="true">⚠ </span>{{ fallo.estado === 404 ? 'No existe ese pedido.' : describirFalloAdmin(fallo) }}</p>
      <RouterLink
        v-if="fallo.estado === 401"
        :to="{ name: 'acceso', query: { destino: ruta.fullPath } }"
      >
        Iniciar sesión
      </RouterLink>
      <button
        v-else-if="fallo.estado !== 403 && fallo.estado !== 404"
        type="button"
        data-reintentar
        :class="['mt-2', boton]"
        @click="reintentar"
      >
        Reintentar
      </button>
    </div>
    <template v-if="pedido">
      <dl class="mb-6 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <template
          v-for="[nombre, valor] in datosGenerales"
          :key="nombre"
        >
          <dt class="text-texto-secundario">
            {{ nombre }}
          </dt>
          <dd class="break-all">
            {{ valor }}
          </dd>
        </template>
      </dl>
      <p class="mb-6 text-sm text-texto-secundario">
        Fechas en hora del centro de México.
      </p>

      <EntregarPedido
        v-if="pedido.estado === 'Enviado'"
        :id="pedido.id"
        :key="pedido.id"
        class="mb-6"
        @entregado="entregado"
        @rechazado="rechazado"
      />

      <h2 class="mb-2 text-xl">
        Productos
      </h2>
      <ul class="mb-6 divide-y divide-borde">
        <li
          v-for="l in pedido.lineas"
          :key="`${l.disenoSlug}/${l.varianteId}`"
          class="py-2"
        >
          <p>{{ l.disenoNombre }}</p>
          <p class="text-sm text-texto-secundario">
            Color: {{ l.color }} · Talla: {{ l.talla }} · Cantidad: {{ l.cantidad }} · Precio unitario: {{ formatearPrecio(l.precioUnitarioMxn) }}
          </p>
        </li>
      </ul>
      <dl class="mb-6 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt class="text-texto-secundario">
          Subtotal
        </dt>
        <dd>{{ formatearPrecio(pedido.subtotalMxn) }}</dd>
        <dt class="text-texto-secundario">
          Envío ({{ pedido.metodoEnvioNombre }})
        </dt>
        <dd>{{ formatearPrecio(pedido.envioMxn) }}</dd>
        <dt class="font-semibold">
          Total
        </dt>
        <dd class="font-semibold">
          {{ formatearPrecio(pedido.totalMxn) }}
        </dd>
      </dl>
      <h2 class="mb-2 text-xl">
        Domicilio de entrega
      </h2>
      <address class="mb-6 not-italic">
        <span
          v-for="(linea, i) in domicilio"
          :key="i"
          class="block"
        >{{ linea }}</span>
      </address>
    </template>
    <p>
      <RouterLink
        :to="{ name: 'admin-pedidos' }"
        class="inline-flex min-h-11 items-center"
      >
        Volver a los pedidos
      </RouterLink>
    </p>
  </main>
</template>
