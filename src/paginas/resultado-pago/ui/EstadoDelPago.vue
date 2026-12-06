<script setup lang="ts">
import { computed, onMounted, useTemplateRef } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { etiquetaEstado, type EstadoPedido } from '@/entidades/pedido'
import { useSesion } from '@/entidades/sesion'
import { formatearPrecio } from '@/entidades/producto'
import { BotonPagar } from '@/funcionalidades/pagar'
import { useEstadoPedido } from '../modelo/useEstadoPedido'

/** `cancelado` solo cambia los textos y ofrece pagar; nunca decide el estado del pago. */
const props = defineProps<{ cancelado?: boolean }>()
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const ruta = useRoute()
const sesion = useSesion()
/** Validado antes de ponerlo en la ruta de la petición. */
const id = computed(() => (typeof ruta.query.pedido === 'string' && UUID.test(ruta.query.pedido) ? ruta.query.pedido : undefined))
const { fase, pedido, error, consultar } = useEstadoPedido(() => id.value, !props.cancelado)

const pagados: Partial<Record<EstadoPedido, string>> = { Pagado: 'pagado', EnProduccion: 'en producción', Enviado: 'enviado', Entregado: 'entregado' }
function describir(estado: EstadoPedido) {
  if (pagados[estado]) return `Pago confirmado. Tu pedido está ${pagados[estado]}.`
  if (estado === 'PendientePago') return 'Tu pedido está pendiente de pago.'
  if (estado === 'Cancelado') return 'Este pedido está cancelado.'
  if (estado === 'Reembolsado') return 'Este pedido está reembolsado.'
  return `${etiquetaEstado(estado)}.`
}
const anuncio = computed(() => {
  if (!id.value || !sesion.activa) return ''
  if (fase.value === 'consultando') return 'Consultando tu pedido…'
  if (fase.value === 'confirmando') return 'Confirmando el pago… La confirmación puede tardar unos momentos.'
  if (fase.value === 'sin-confirmar') return 'Todavía no tenemos la confirmación de tu pago. Con esto no podemos decir si se completó o no; algunos métodos, como OXXO, tardan más en confirmarse. Vuelve a consultar más tarde.'
  return fase.value === 'listo' && pedido.value ? describir(pedido.value.estado) : ''
})

const titulo = useTemplateRef('titulo')
onMounted(() => titulo.value?.focus())
const boton = 'min-h-11 rounded border border-borde px-4 py-2 text-texto hover:border-texto-secundario'
</script>

<template>
  <main class="mx-auto max-w-3xl px-4 py-8 text-texto sm:px-6">
    <h1
      ref="titulo"
      tabindex="-1"
      class="mb-4 text-3xl"
    >
      {{ cancelado ? 'Saliste de la página de pago' : 'Resultado del pago' }}
    </h1>
    <p
      role="status"
      class="mb-4 min-h-6"
    >
      {{ anuncio }}
    </p>
    <p v-if="!id">
      La dirección no indica un pedido válido, así que no podemos mostrar su estado.
    </p>
    <template v-else-if="!sesion.activa">
      <p class="mb-2">
        Inicia sesión para consultar el estado de tu pedido.
      </p>
      <RouterLink
        :to="{ name: 'acceso', query: { destino: ruta.fullPath } }"
        class="inline-flex min-h-11 items-center"
      >
        Iniciar sesión
      </RouterLink>
    </template>
    <template v-else>
      <div
        v-if="fase === 'error'"
        role="alert"
        class="mb-4 rounded border border-error p-3"
      >
        <p><span aria-hidden="true">⚠ </span>{{ error }}</p>
      </div>
      <p
        v-if="pedido"
        class="mb-4"
      >
        Total del pedido: <span data-total>{{ formatearPrecio(pedido.totalMxn) }}</span>
      </p>
      <button
        v-if="fase === 'error' || fase === 'sin-confirmar' || (fase === 'listo' && pedido?.estado === 'PendientePago')"
        type="button"
        data-consultar
        :class="[boton, 'mb-4']"
        @click="consultar"
      >
        Consultar de nuevo
      </button>
      <p
        v-if="pedido"
        class="mb-4"
      >
        <RouterLink
          :to="{ name: 'pedido', params: { id: pedido.id } }"
          class="inline-flex min-h-11 items-center"
        >
          Ver el detalle del pedido
        </RouterLink>
      </p>
      <BotonPagar
        v-if="cancelado && fase === 'listo' && pedido?.estado === 'PendientePago'"
        :pedido="pedido"
        @actualizado="pedido = $event"
      />
    </template>
    <p class="mt-6 flex flex-wrap gap-x-4">
      <RouterLink
        :to="{ name: 'pedidos' }"
        class="inline-flex min-h-11 items-center"
      >
        Mis pedidos
      </RouterLink>
      <RouterLink
        :to="{ name: 'carrito' }"
        class="inline-flex min-h-11 items-center"
      >
        Ir al carrito
      </RouterLink>
      <RouterLink
        :to="{ name: 'catalogo' }"
        class="inline-flex min-h-11 items-center"
      >
        Ver el catálogo
      </RouterLink>
    </p>
  </main>
</template>
