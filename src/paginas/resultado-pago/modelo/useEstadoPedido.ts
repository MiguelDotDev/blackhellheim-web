import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { crearClienteApi, type components } from '@/compartido/api'
import { useSesion } from '@/entidades/sesion'
import { obtenerPedido } from '@/funcionalidades/pagar'

/** Esperas entre consultas: 5 intentos en total (plan, D2). */
export const ESPERAS_MS = [1000, 2000, 4000, 8000]

export type Fase = 'consultando' | 'confirmando' | 'listo' | 'sin-confirmar' | 'error'

/** El estado sale solo de `GET /pedidos/{id}`; el id de la dirección únicamente dice cuál consultar. */
export function useEstadoPedido(id: () => string | undefined, esperarConfirmacion: boolean) {
  const sesion = useSesion()
  const fase = ref<Fase>('consultando')
  const pedido = shallowRef<components['schemas']['PedidoDto']>()
  const error = ref('')
  /** Las respuestas y esperas de consultas anteriores se ignoran. */
  let version = 0

  async function consultar() {
    const mia = ++version
    pedido.value = undefined
    error.value = ''
    fase.value = 'consultando'
    const buscado = id()
    if (!buscado || !sesion.activa) return
    const api = crearClienteApi(undefined, { obtenerToken: () => sesion.token, renovar: sesion.renovar })
    for (let intento = 0; ; intento++) {
      const r = await obtenerPedido(api, buscado)
      if (mia !== version) return
      const espera = esperarConfirmacion ? ESPERAS_MS[intento] : undefined
      if (r.ok) {
        pedido.value = r.data
        error.value = ''
        if (r.data.estado !== 'PendientePago' || !esperarConfirmacion) return void (fase.value = 'listo')
        if (espera === undefined) return void (fase.value = 'sin-confirmar')
        fase.value = 'confirmando'
      } else {
        error.value = r.estado === 404 ? 'No encontramos ese pedido en tu cuenta.'
          : r.estado === 0 ? 'No hay conexión con el servidor, así que no pudimos consultar tu pedido.'
          : r.detalle ?? 'No pudimos consultar tu pedido.'
        // Un 4xx no cambia por insistir.
        if (espera === undefined || (r.estado >= 400 && r.estado < 500)) return void (fase.value = 'error')
        fase.value = 'confirmando'
      }
      await new Promise((seguir) => setTimeout(seguir, espera))
      if (mia !== version) return
    }
  }

  async function alRecuperarRed() {
    // Sin sesión puede ser que la renovación inicial fallara por falta de red; al activarse, el `watch` consulta.
    if (!sesion.activa) await sesion.renovar()
    else if (fase.value === 'error' || fase.value === 'sin-confirmar') await consultar()
  }

  watch([id, () => sesion.activa], consultar, { immediate: true })
  onMounted(() => addEventListener('online', alRecuperarRed))
  onBeforeUnmount(() => {
    version++
    removeEventListener('online', alRecuperarRed)
  })

  return { fase, pedido, error, consultar }
}
