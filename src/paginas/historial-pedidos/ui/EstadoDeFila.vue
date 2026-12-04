<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue'
import { crearClienteApi, type components } from '@/compartido/api'
import { etiquetaEstado, formatearFecha, obtenerPedido, type Pedido } from '@/entidades/pedido'
import { formatearPrecio } from '@/entidades/producto'
import { useSesion } from '@/entidades/sesion'
import { BotonPagar } from '@/funcionalidades/pagar'

const props = defineProps<{ resumen: components['schemas']['PedidoResumenDto'] }>()
const sesion = useSesion()
const pedido = shallowRef<Pedido>()
const sinComprobar = ref(false)
/** En cuanto hay detalle manda sobre el listado, para no ofrecer pagar junto a un total o estado viejos. */
const actual = computed(() => pedido.value ?? props.resumen)
let montado = true
onBeforeUnmount(() => (montado = false))

/** «Pagar» solo se ofrece según `GET /pedidos/{id}`; el listado solo decide a cuáles preguntar. */
async function comprobar() {
  const r = await obtenerPedido(crearClienteApi(undefined, { obtenerToken: () => sesion.token, renovar: sesion.renovar }), props.resumen.id)
  if (!montado) return
  if (r.ok) pedido.value = r.data
  else sinComprobar.value = true
}
if (props.resumen.estado === 'PendientePago') void comprobar()
</script>

<template>
  <p>{{ etiquetaEstado(actual.estado) }} · {{ formatearPrecio(Number(actual.totalMxn)) }}</p>
  <BotonPagar
    v-if="pedido?.estado === 'PendientePago'"
    :pedido="pedido"
    :referencia="`pedido del ${formatearFecha(pedido.creadoUtc)}, número ${pedido.id}`"
    class="mt-2"
    @actualizado="pedido = $event"
  />
  <p
    v-else-if="sinComprobar"
    data-sin-comprobar
    class="text-sm text-texto-secundario"
  >
    No pudimos comprobar si este pedido se puede pagar. Ábrelo para volver a intentarlo.
  </p>
</template>
