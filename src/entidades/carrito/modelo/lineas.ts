import type { components } from '@/compartido/api'

/** Textos solo para mostrar la línea cuando no hay catálogo a mano. No se envían al API. */
export interface Etiquetas {
  nombre?: string
  color?: string
  talla?: string
}
/** Una línea es la pareja diseño + variante con su cantidad. Nunca lleva precios (FR-001). */
export type Linea = components['schemas']['LineaFusionSolicitud'] & Etiquetas
export type ClaveLinea = Pick<Linea, 'disenoSlug' | 'varianteId'>

export const MAX_LINEAS = 20
export const MAX_CANTIDAD = 10

export const misma = (a: ClaveLinea, b: ClaveLinea) => a.disenoSlug === b.disenoSlug && a.varianteId === b.varianteId
export const cantidadValida = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= MAX_CANTIDAD

/** Copia solo las etiquetas con texto; cualquier otro campo se descarta. */
export const etiquetasDe = (l: object = {}): Etiquetas =>
  Object.fromEntries(Object.entries(l).filter(([c, v]) => ['nombre', 'color', 'talla'].includes(c) && typeof v === 'string' && v))

/** Lo leído del navegador no es de fiar: solo pasan líneas bien formadas, y sin campos de más. */
export function limpiar(valor: unknown): Linea[] {
  if (!Array.isArray(valor)) return []
  return (valor as Partial<Linea>[])
    .filter((l) => typeof l?.disenoSlug === 'string' && typeof l.varianteId === 'string' && cantidadValida(l.cantidad))
    .map((l) => ({ disenoSlug: l.disenoSlug!, varianteId: l.varianteId!, cantidad: l.cantidad!, ...etiquetasDe(l) }))
    .slice(0, MAX_LINEAS)
}
