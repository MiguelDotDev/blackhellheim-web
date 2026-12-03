import type { Resultado } from '@/compartido/api'

export interface Fallo { mensaje: string; errores: string[] }

/** El `detail` del ProblemDetails manda; si no llega, un texto propio. */
export function describirFallo(r: Extract<Resultado<unknown>, { ok: false }>): Fallo {
  const respaldo = r.estado === 0 ? 'No hay conexión con el servidor.' : 'El servidor no pudo atender la solicitud.'
  return { mensaje: `${r.detalle ?? respaldo} Tu carrito no se pierde.`, errores: Object.values(r.errores ?? {}).flat() }
}
