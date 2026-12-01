/** `estado` 0 = sin respuesta del servidor (red). */
export type Resultado<T> = { ok: true; data: T } | { ok: false; estado: number; errores?: Record<string, string[]> }
type Crudo<T> = { data?: T; error?: { errores?: Record<string, string[]> }; response: Response }

/** Unifica éxito/error del cliente generado. */
export async function resolver<T>(llamada: () => Promise<Crudo<T>>): Promise<Resultado<T>> {
  try {
    const { data, error, response } = await llamada()
    return data !== undefined ? { ok: true, data } : { ok: false, estado: response.status, errores: error?.errores }
  } catch {
    return { ok: false, estado: 0 }
  }
}
