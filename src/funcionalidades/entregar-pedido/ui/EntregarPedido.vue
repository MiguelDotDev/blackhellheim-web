<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import { crearClienteApi } from '@/compartido/api'
import { describirFalloAdmin, entregarPedido, numeroCorto, type PedidoAdmin } from '@/entidades/pedido'
import { useSesion } from '@/entidades/sesion'

const props = defineProps<{ id: string }>()
const emit = defineEmits<{
  entregado: [pedido: PedidoAdmin]
  /** La entrega no se confirmó: quien escucha muestra el motivo y vuelve a pedir el pedido. */
  rechazado: [motivo: string]
}>()
const sesion = useSesion()
const enviando = ref(false)
const dialogo = useTemplateRef('dialogo')

async function confirmar() {
  if (enviando.value) return
  enviando.value = true
  const r = await entregarPedido(crearClienteApi(undefined, { obtenerToken: () => sesion.token, renovar: sesion.renovar }), props.id)
  enviando.value = false
  dialogo.value?.close()
  if (r.ok) return emit('entregado', r.data)
  if (r.estado === 409) return emit('rechazado', r.detalle ?? 'El pedido no admite marcarse como entregado.')
  if (r.estado === 404) return emit('rechazado', 'Ese pedido ya no existe.')
  // Sin respuesta o 5xx no se sabe si se aplicó.
  if (r.estado === 0 || r.estado >= 500) return emit('rechazado', 'No sabemos si el pedido quedó entregado: revisa su estado antes de repetir.')
  emit('rechazado', describirFalloAdmin(r))
}
const boton = 'min-h-11 rounded border border-borde px-4 py-2 text-texto hover:border-texto-secundario aria-disabled:opacity-60'
</script>

<template>
  <div>
    <button
      type="button"
      data-entregar
      :class="boton"
      @click="dialogo?.showModal()"
    >
      Marcar como entregado
    </button>
    <dialog
      ref="dialogo"
      aria-labelledby="entregar-titulo"
      aria-describedby="entregar-aviso"
      class="m-auto max-w-sm rounded border border-borde bg-tarjeta p-4 text-texto"
      @cancel="enviando && $event.preventDefault()"
    >
      <h2
        id="entregar-titulo"
        class="mb-2 text-xl"
      >
        ¿Marcar el pedido {{ numeroCorto(id) }} como entregado?
      </h2>
      <p
        id="entregar-aviso"
        class="mb-4"
      >
        Esta acción no se puede deshacer.
      </p>
      <p
        role="status"
        class="min-h-6"
      >
        {{ enviando ? 'Marcando como entregado…' : '' }}
      </p>
      <div class="flex flex-wrap gap-3">
        <!-- Primero «Cancelar»: es el que recibe el foco al abrir. -->
        <button
          type="button"
          data-cancelar
          :aria-disabled="enviando"
          :class="boton"
          @click="!enviando && dialogo?.close()"
        >
          Cancelar
        </button>
        <button
          type="button"
          data-confirmar
          :aria-disabled="enviando"
          :class="boton"
          @click="confirmar"
        >
          Sí, marcar como entregado
        </button>
      </div>
    </dialog>
  </div>
</template>
