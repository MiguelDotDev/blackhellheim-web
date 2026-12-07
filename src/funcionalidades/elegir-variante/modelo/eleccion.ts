import type { Playera, Variante } from '@/entidades/producto'

export const buscarVariante = (p: Playera, color: string, talla: string) => p.variantes.find((v) => v.color === color && v.talla === talla)

/** Sin color, mira la talla en cualquiera; sin talla, el color en cualquiera. */
export const hayDisponible = (p: Playera, color: string, talla: string) =>
  p.variantes.some((v) => v.disponible && (!color || v.color === color) && (!talla || v.talla === talla))

/** Mockups del color (el frente primero); si no hay, las imágenes generales. */
export function imagenesDeColor(p: Playera, color: string): string[] {
  const propias = p.imagenesPorColor.filter((i) => i.color === color)
  propias.sort((a, b) => Number(b.posicion === 'front') - Number(a.posicion === 'front'))
  return propias.length ? propias.map((i) => i.url) : p.imagenes
}

/** Qué falta o por qué no se puede comprar; `undefined` = la variante elegida se puede comprar. */
export function motivoSinCompra(p: Playera, color: string, talla: string) {
  if (!color) return talla ? 'Elige un color.' : 'Elige color y talla.'
  if (!talla) return 'Elige una talla.'
  if (!buscarVariante(p, color, talla)?.disponible) return 'Esta combinación no está disponible.'
}

/** Línea que se manda al carrito para una variante. La usan la ficha y el agregado rápido del catálogo. */
export const lineaDeCarrito = (p: Playera, v: Variante) => ({ disenoSlug: p.slug, varianteId: v.varianteId, nombre: p.nombre, color: v.color, talla: v.talla })
