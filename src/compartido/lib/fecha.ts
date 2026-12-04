const formato = new Intl.DateTimeFormat('es-MX', { dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Mexico_City' })

/** Hora del centro de México, sea cual sea la zona del navegador. */
export function formatearFecha(iso: string | number) {
  const fecha = new Date(iso)
  return Number.isNaN(fecha.getTime()) ? 'Fecha no disponible' : formato.format(fecha)
}
