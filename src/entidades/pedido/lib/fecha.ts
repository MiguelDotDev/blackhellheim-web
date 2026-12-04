/** Número corto para reconocer un pedido a simple vista: los primeros 8 caracteres de su id. */
export const numeroCorto = (id: string) => id.slice(0, 8).toUpperCase()

const formato = new Intl.DateTimeFormat('es-MX', { dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Mexico_City' })

/** Hora del centro de México, sea cual sea la zona del navegador. */
export function formatearFecha(iso: string) {
  const fecha = new Date(iso)
  return Number.isNaN(fecha.getTime()) ? 'Fecha no disponible' : formato.format(fecha)
}
