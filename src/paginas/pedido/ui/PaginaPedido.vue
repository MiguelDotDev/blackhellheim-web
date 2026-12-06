<script setup lang="ts">
import { computed, nextTick, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { crearClienteApi } from '@/compartido/api'
import { describirFalloConsulta, etiquetaEstado, formatearFecha, obtenerPedido, type Pedido } from '@/entidades/pedido'
import { formatearPrecio } from '@/entidades/producto'
import { useSesion } from '@/entidades/sesion'
import { BotonPagar } from '@/funcionalidades/pagar'

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
/** El mismo texto para un pedido inexistente, ajeno o con un id imposible. */
const NO_ENCONTRADO = 'No encontramos ese pedido en tu cuenta.'
const ruta = useRoute()
const sesion = useSesion()
const id = computed(() => (typeof ruta.params.id === 'string' ? ruta.params.id : ''))
const pedido = shallowRef<Pedido>()
const error = ref('')
const noEncontrado = ref(false)
const cargando = ref(false)
const titulo = useTemplateRef('titulo')
/** Las respuestas de consultas anteriores se ignoran. */
let version = 0

/** El pedido sale siempre de la API: no se guarda ni se deduce de la dirección. */
async function consultar() {
  const mia = ++version
  pedido.value = undefined
  error.value = ''
  noEncontrado.value = false
  // Validado antes de ponerlo en la ruta de la petición.
  if (!UUID.test(id.value)) {
    cargando.value = false
    return void (noEncontrado.value = true)
  }
  if (!sesion.activa) return void (cargando.value = false)
  cargando.value = true
  const r = await obtenerPedido(crearClienteApi(undefined, { obtenerToken: () => sesion.token, renovar: sesion.renovar }), id.value)
  if (mia !== version) return
  cargando.value = false
  if (r.ok) pedido.value = r.data
  else if (r.estado === 404) noEncontrado.value = true
  else error.value = describirFalloConsulta(r.estado)
}

async function reintentar() {
  // El botón desaparece al consultar: el foco no debe caer en `body`.
  titulo.value?.focus()
  await consultar()
  await nextTick()
}

watch([id, () => sesion.activa], () => {
  if (ruta.name === 'pedido') void consultar()
}, { immediate: true })
onMounted(() => titulo.value?.focus())

/** Solo https y sin credenciales: el backend ya filtra, pero la web no confía en el valor (T-FR-004). */
function urlSegura(url: string | null | undefined) {
  try {
    const u = new URL(url ?? '')
    return u.protocol === 'https:' && !u.username && !u.password
  } catch {
    return false
  }
}

const domicilio = computed(() => {
  const d = pedido.value?.domicilio
  if (!d) return []
  return [d.destinatario, d.calle, [d.ciudad, d.estado, d.codigoPostal].filter(Boolean).join(', '), d.telefono && `Teléfono: ${d.telefono}`].filter(Boolean)
})
</script>

<template>
  <main class="mx-auto max-w-3xl px-4 py-8 text-texto sm:px-6">
    <h1
      ref="titulo"
      tabindex="-1"
      class="mb-4 text-3xl"
    >
      Detalle del pedido
    </h1>
    <p
      role="status"
      class="mb-4 min-h-6"
    >
      {{ cargando ? 'Consultando tu pedido…' : pedido ? `Estado del pedido: ${etiquetaEstado(pedido.estado)}.` : '' }}
    </p>
    <p
      v-if="noEncontrado"
      role="alert"
    >
      {{ NO_ENCONTRADO }}
    </p>
    <div
      v-else-if="error"
      role="alert"
      class="mb-4 rounded border border-error p-3"
    >
      <p><span aria-hidden="true">⚠ </span>{{ error }}</p>
      <button
        type="button"
        data-reintentar
        class="mt-2 min-h-11 rounded border border-borde px-3 py-1"
        @click="reintentar"
      >
        Reintentar
      </button>
    </div>
    <template v-if="pedido">
      <dl class="mb-6 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt class="text-texto-secundario">
          Número de pedido
        </dt>
        <dd class="break-all">
          {{ pedido.id }}
        </dd>
        <dt class="text-texto-secundario">
          Estado
        </dt>
        <dd data-estado>
          {{ etiquetaEstado(pedido.estado) }}
        </dd>
        <dt class="text-texto-secundario">
          Creado (hora del centro de México)
        </dt>
        <dd>{{ formatearFecha(pedido.creadoUtc) }}</dd>
        <template v-if="pedido.codigoCreadora">
          <dt class="text-texto-secundario">
            Código de creadora
          </dt>
          <dd data-codigo-creadora>
            {{ pedido.codigoCreadora }}
          </dd>
        </template>
        <template v-if="pedido.pagadoUtc">
          <dt class="text-texto-secundario">
            Pagado (hora del centro de México)
          </dt>
          <dd data-pagado>
            {{ formatearFecha(pedido.pagadoUtc) }}
          </dd>
        </template>
      </dl>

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
        <dd
          data-total
          class="font-semibold"
        >
          {{ formatearPrecio(pedido.totalMxn) }}
        </dd>
      </dl>

      <div
        role="status"
        data-aviso-pendiente
      >
        <p
          v-if="pedido.estado === 'PendientePago'"
          class="mb-4 rounded border border-borde p-3"
        >
          Algunos métodos de pago, como OXXO, tardan en confirmarse: si ya pagaste, el pedido puede seguir pendiente un tiempo. Si tu ficha de pago venció, puedes pagar de nuevo.
        </p>
      </div>

      <BotonPagar
        v-if="pedido.estado === 'PendientePago'"
        :pedido="pedido"
        class="mb-6"
        @actualizado="pedido = $event"
      />

      <h2 class="mb-2 text-xl">
        Dirección de envío
      </h2>
      <address class="mb-6 not-italic">
        <span
          v-for="linea in domicilio"
          :key="String(linea)"
          class="block"
        >{{ linea }}</span>
      </address>

      <section
        v-if="pedido.envios?.length"
        data-seguimiento
        aria-labelledby="seguimiento"
      >
        <h2
          id="seguimiento"
          class="mb-2 text-xl"
        >
          Seguimiento del envío
        </h2>
        <ul class="mb-6 space-y-3">
          <li
            v-for="(e, i) in pedido.envios"
            :key="i"
            data-envio
            class="rounded border border-borde p-3"
          >
            <p class="font-semibold">
              {{ e.transportista || 'Paquetería no indicada' }}
            </p>
            <p class="break-all">
              Guía: {{ e.numero || 'Guía no indicada' }}
            </p>
            <p class="text-sm text-texto-secundario">
              Enviado (hora del centro de México): {{ formatearFecha(e.enviadoUtc) }}
            </p>
            <a
              v-if="urlSegura(e.url)"
              :href="e.url!"
              target="_blank"
              rel="noopener noreferrer"
              class="mt-2 inline-flex min-h-11 items-center underline"
            >Rastrear paquete{{ e.transportista ? ` con ${e.transportista}` : '' }}{{ e.numero ? `, guía ${e.numero}` : '' }} (se abre en otra pestaña)</a>
          </li>
        </ul>
      </section>
    </template>
    <p class="mt-6">
      <RouterLink :to="{ name: 'pedidos' }">
        Mis pedidos
      </RouterLink> · <RouterLink :to="{ name: 'catalogo' }">
        Ver el catálogo
      </RouterLink>
    </p>
  </main>
</template>
