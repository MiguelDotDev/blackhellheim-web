/** Texto de un fallo al consultar pedidos; `estado` 0 = sin respuesta. */
export function describirFalloConsulta(estado: number) {
  if (estado === 0) return 'No hubo respuesta del servidor. Revisa tu conexión y reintenta.'
  if (estado >= 500) return 'El servidor tuvo un problema y no pudimos hacer la consulta. Reintenta en unos momentos.'
  if (estado === 401) return 'No pudimos confirmar tu sesión. Reintenta o vuelve a iniciar sesión.'
  return 'No pudimos hacer la consulta.'
}
