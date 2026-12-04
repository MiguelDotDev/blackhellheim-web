<script setup lang="ts">
import { formatearPrecio } from '@/entidades/producto'
import type { Pedido } from '../api/crearPedido'
import type { LineaCheckout } from '../modelo/useCheckout'

/** Importes y domicilio salen del pedido; de `vistas` solo los nombres, que el pedido no trae. */
const props = defineProps<{ pedido: Pedido; vistas: LineaCheckout[] }>()
function nombre(varianteId: string, slug: string) {
  const v = props.vistas.find((x) => x.varianteId === varianteId && x.disenoSlug === slug)
  return v ? `${v.disenoNombre}, ${v.color}, talla ${v.talla}` : slug
}
</script>

<template>
  <div data-resumen-pedido>
    <ul
      aria-label="Playeras del pedido"
      class="mb-4"
    >
      <li
        v-for="l in pedido.lineas"
        :key="`${l.disenoSlug}/${l.varianteId}`"
      >
        {{ nombre(l.varianteId, l.disenoSlug) }} × {{ l.cantidad }}, {{ formatearPrecio(l.precioUnitarioMxn) }} c/u
      </li>
    </ul>
    <p>Enviar a {{ pedido.domicilio.destinatario }}: {{ pedido.domicilio.calle }}, {{ pedido.domicilio.ciudad }}, {{ pedido.domicilio.estado }}, C.P. {{ pedido.domicilio.codigoPostal }}</p>
    <p v-if="pedido.codigoCreadora">
      Código de creadora: {{ pedido.codigoCreadora }}
    </p>
    <dl class="my-4 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
      <dt>Subtotal</dt>
      <dd>{{ formatearPrecio(pedido.subtotalMxn) }}</dd>
      <dt>{{ pedido.metodoEnvioNombre }}</dt>
      <dd>{{ formatearPrecio(pedido.envioMxn) }}</dd>
      <dt class="text-xl">
        Total
      </dt>
      <dd
        data-total
        class="text-xl"
      >
        {{ formatearPrecio(pedido.totalMxn) }}
      </dd>
    </dl>
  </div>
</template>
