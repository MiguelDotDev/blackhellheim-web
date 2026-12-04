/** `estado` 0 = sin respuesta del servidor (red). `codigo` y `detalle` vienen de ProblemDetails. */
export type Resultado<T> =
  | { ok: true; data: T }
  | { ok: false; estado: number; codigo?: string; detalle?: string; errores?: Record<string, string[]>; espera?: number }
type Problema = { codigo?: string; retryAfter?: number; detail?: string; errores?: Record<string, string[]> }
type Crudo<T> = { data?: T; error?: Problema; response: Response }

/** Sin respuesta o error del servidor: lo único que permite enseñar una copia guardada (nunca 401, 403 ni 404). */
export const sinServidor = (r: { estado: number }) => r.estado === 0 || r.estado >= 500

/** Unifica éxito/error del cliente generado. */
export async function resolver<T>(llamada: () => Promise<Crudo<T>>): Promise<Resultado<T>> {
  try {
    const { data, error, response } = await llamada()
    // Un 204 es éxito sin cuerpo: manda el estado HTTP, no la presencia de datos.
    if (response.ok) return { ok: true, data: data as T }
    return { ok: false, estado: response.status, codigo: error?.codigo, detalle: error?.detail, errores: error?.errores, espera: error?.retryAfter }
  } catch {
    return { ok: false, estado: 0 }
  }
}
