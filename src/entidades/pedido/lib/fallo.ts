/** Texto de un fallo al consultar pedidos; `estado` 0 = sin respuesta. */
export function describirFalloConsulta(estado: number) {
  if (estado === 0) return 'No hubo respuesta del servidor. Revisa tu conexión y reintenta.'
  if (estado >= 500) return 'El servidor tuvo un problema y no pudimos hacer la consulta. Reintenta en unos momentos.'
  if (estado === 401) return 'No pudimos confirmar tu sesión. Reintenta o vuelve a iniciar sesión.'
  return 'No pudimos hacer la consulta.'
}

/** Fallo de una consulta de administración; el 404 lo explica cada página. */
export function describirFalloAdmin({ estado, espera }: { estado: number; espera?: number }) {
  if (estado === 403) return 'Tu cuenta no tiene permiso de administración.'
  if (estado === 401) return 'Tu sesión terminó. Inicia sesión de nuevo.'
  if (estado === 429) return `Hay demasiadas solicitudes. Espera ${espera ? `${espera} segundos` : 'un momento'} y reintenta.`
  return describirFalloConsulta(estado)
}
