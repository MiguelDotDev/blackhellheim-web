import type { Resultado } from '@/compartido/api'

export interface Fallo { mensaje: string; errores: string[] }

type Fallido = Extract<Resultado<unknown>, { ok: false }>

/** Sin respuesta o 5xx al crear: no se sabe si hay pedido ni qué pasó con el carrito. */
export const sinConfirmar = (r: Fallido) => r.estado === 0 || r.estado >= 500
const avisoSinConfirmar = 'No pudimos confirmar si se creó tu pedido. Vuelve a intentarlo; si ya existe, usaremos el mismo.'

export function describirFalloDePedido(r: Fallido): Fallo {
  if (!sinConfirmar(r)) return describirFallo(r)
  return { mensaje: [r.estado && r.detalle, avisoSinConfirmar].filter(Boolean).join(' '), errores: [] }
}

/** El `detail` del ProblemDetails manda; si no llega, un texto propio. */
export function describirFallo(r: Fallido): Fallo {
  const respaldo = r.estado === 0 ? 'No hay conexión con el servidor.' : 'El servidor no pudo atender la solicitud.'
  return { mensaje: `${r.detalle ?? respaldo} Tu carrito no se pierde.`, errores: Object.values(r.errores ?? {}).flat() }
}
