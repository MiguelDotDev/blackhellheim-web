<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef } from 'vue'
import { RouterLink } from 'vue-router'
import { crearClienteApi, type components, type Resultado } from '@/compartido/api'
import { formatearPrecio } from '@/entidades/producto'
import { useSesion } from '@/entidades/sesion'
import { iniciarPago } from '../api/iniciarPago'
import { obtenerPedido } from '@/entidades/pedido'

type Pedido = components['schemas']['PedidoDto']
/** `referencia` completa el nombre accesible cuando hay varios botones en la misma página. */
const props = defineProps<{ pedido: Pedido; referencia?: string }>()
const emit = defineEmits<{ actualizado: [pedido: Pedido] }>()
const sesion = useSesion()
/** Sigue en true tras redirigir: no se vuelve a llamar mientras carga Stripe. */
const enviando = ref(false)
const fallo = shallowRef<{ mensaje: string; errores?: string[]; verEstado?: boolean; reintentar?: boolean }>()
const nuevoTotal = ref('')
const aviso = useTemplateRef('aviso')
const cambio = useTemplateRef('cambio')
let montado = true

function describir(r: Extract<Resultado<unknown>, { ok: false }>) {
  const errores = Object.values(r.errores ?? {}).flat()
  // El API usa 409 para varias causas (ficha pendiente, cobro en revisión, pedido ya no pendiente): manda su `detail`.
  if (r.estado === 409) return { mensaje: r.detalle ?? 'El pedido tiene un conflicto que impide iniciar otro pago.', verEstado: true }
  if (r.estado === 0) return { mensaje: 'No hubo respuesta del servidor. Revisa tu conexión y reintenta.', reintentar: true }
  if (r.estado >= 500) return { mensaje: `${r.detalle ?? 'El servicio de pago no pudo responder.'} Puedes reintentar en unos momentos.`, reintentar: true }
  return { mensaje: `No se pudo iniciar el pago de este pedido. ${r.detalle ?? ''}`.trim(), errores }
}

async function pagar() {
  if (enviando.value) return
  enviando.value = true
  fallo.value = undefined
  nuevoTotal.value = ''
  const api = crearClienteApi(undefined, { obtenerToken: () => sesion.token, renovar: sesion.renovar })
  const r = await iniciarPago(api, props.pedido.id)
  if (!montado) return
  // Solo https: evita seguir una dirección `javascript:` o sin cifrar (plan, R-2).
  if (r.ok && URL.parse(r.data.url)?.protocol === 'https:') {
    // Una sesión nueva recalcula los importes: si el total guardado ya no es el mostrado, se enseña antes de salir.
    const actual = await obtenerPedido(api, props.pedido.id)
    if (!montado) return
    // Si la consulta falla se continúa: Stripe muestra el importe antes de cobrar.
    if (!actual.ok || actual.data.totalMxn === props.pedido.totalMxn) return location.assign(r.data.url)
    nuevoTotal.value = formatearPrecio(actual.data.totalMxn)
    emit('actualizado', actual.data)
    enviando.value = false
    await nextTick()
    cambio.value?.focus()
    return
  }
  fallo.value = r.ok ? { mensaje: 'El servidor devolvió una dirección de pago no válida.', reintentar: true } : describir(r)
  enviando.value = false
  await nextTick()
  aviso.value?.focus()
}

// Al volver con «atrás» desde Stripe el navegador puede restaurar la página tal como quedó.
const restaurar = (e: PageTransitionEvent) => {
  if (e.persisted) enviando.value = false
}
onMounted(() => addEventListener('pageshow', restaurar))
onBeforeUnmount(() => {
  montado = false
  removeEventListener('pageshow', restaurar)
})
</script>

<template>
  <div>
    <div
      v-if="fallo"
      ref="aviso"
      data-fallo-pago
      role="alert"
      tabindex="-1"
      class="mb-3 rounded border border-error p-3"
    >
      <p><span aria-hidden="true">⚠ </span>{{ fallo.mensaje }}</p>
      <ul v-if="fallo.errores?.length">
        <li
          v-for="e in fallo.errores"
          :key="e"
        >
          {{ e }}
        </li>
      </ul>
      <RouterLink
        v-if="fallo.verEstado"
        :to="{ path: '/pago/resultado', query: { pedido: pedido.id } }"
      >
        Ver el estado del pedido
      </RouterLink>
    </div>
    <p
      v-if="nuevoTotal"
      ref="cambio"
      data-total-cambiado
      role="alert"
      tabindex="-1"
      class="mb-3 rounded border border-borde p-3"
    >
      El total de tu pedido cambió: ahora es {{ nuevoTotal }}. Pulsa «Pagar» de nuevo para continuar.
    </p>
    <button
      type="button"
      data-pagar
      :aria-disabled="enviando"
      class="min-h-11 rounded bg-primario px-4 py-2 font-semibold text-sobre-primario hover:bg-primario-hover aria-disabled:cursor-wait"
      @click="pagar"
    >
      {{ fallo?.reintentar ? 'Reintentar el pago' : 'Pagar' }}<span
        v-if="referencia"
        class="sr-only"
      >, {{ referencia }}</span>
    </button>
    <p
      role="status"
      data-estado-pago
      class="min-h-6 text-sm text-texto-secundario"
    >
      {{ enviando ? 'Abriendo la página de pago…' : '' }}
    </p>
  </div>
</template>
