import type { components } from '../src/compartido/api/generado/esquema.d.ts'

type Esquemas = components['schemas']

// Datos copiados del catálogo de producción (2026-12-01).
const blob = 'https://bhhst229976c3.blob.core.windows.net/arte'
const arte = `${blob}/4e284f929a7c4fc899228fda0ab5eb5a.png`
const colores = [{ nombre: 'Aqua', codigo: '#008db5' }, { nombre: 'Ash', codigo: '#f0f1ea' }]
const tallas = ['S', 'M', 'L', 'XL', '2XL']
const ids = [
  '956db358-8aa2-4b2a-8379-37a53b7fad9a', 'c038c2d7-0f73-4960-908a-bbdf01f7cb85', 'ccc0fa1a-6f5a-4b1e-97e6-b34ff5601148', '12da5818-72db-433d-89db-2f3832c688f0', '11143a5e-7456-4285-bace-ec1f85cd759a',
  'e82d2b35-2ee5-4d04-b528-a003821acc75', 'c145ee5e-d1f9-4be2-93fd-fe89ef781b91', '81e9ce11-7a03-4c56-8c62-e60dfb768771', '52a8b07e-e81e-45ac-9f4b-1bb4a4e78554', 'ddc5e30f-252f-41e1-b657-20fcbfcf6088',
]

export const playera: Esquemas['PlayeraDetalleDto'] = {
  slug: 'playera-de-prueba-colorida',
  nombre: 'Playera de Prueba Colorida',
  descripcion: 'Es una playera de prueba inicial',
  imagenes: [arte],
  colores,
  tallas,
  variantes: colores.flatMap((c, i) =>
    tallas.map((talla, t) => ({ varianteId: ids[i * tallas.length + t], color: c.nombre, codigoColor: c.codigo, talla, precioMxn: talla === '2XL' ? 479 : 439, disponible: true }))),
  imagenesPorColor: colores.map((c) => ({ color: c.nombre, posicion: 'front', url: `${blob}/mockups/be17c53d2eec4d44800fda5c9a43a655/${c.nombre.toLowerCase()}-front.png` })),
}

// Valores observados en producción: el contrato declara `orden` como texto libre.
const ordenes = ['novedad', 'precio_asc', 'precio_desc', 'nombre']

/** Listado: devuelve los errores por campo o la página. */
export function listarPlayeras(consulta: Record<string, string | undefined>): { errores: Record<string, string[]> } | { pagina: Esquemas['PaginaPlayerasDto'] } {
  const numero = (v: string | undefined) => (v ? Number(v) : undefined)
  const pagina = numero(consulta.pagina) ?? 1
  const tamano = numero(consulta.tamano) ?? 12
  const min = numero(consulta.precioMin)
  const max = numero(consulta.precioMax)
  const errores: Record<string, string[]> = {}
  if (!(pagina >= 1)) errores.pagina = ['La página debe ser 1 o mayor.']
  if (!(tamano >= 1 && tamano <= 50)) errores.tamano = ['El tamaño debe estar entre 1 y 50.']
  if (min !== undefined && !(min >= 0)) errores.precioMin = ['El precio mínimo no puede ser negativo.']
  else if (min !== undefined && max !== undefined && min > max) errores.precioMin = ['El precio mínimo no puede ser mayor que el máximo.']
  if (consulta.orden && !ordenes.includes(consulta.orden)) errores.orden = [`El orden debe ser uno de: ${ordenes.join(', ')}.`]
  if (Object.keys(errores).length) return { errores }

  const igual = (filtro: string | undefined, valor: string) => !filtro || filtro.toLowerCase() === valor.toLowerCase()
  const texto = consulta.texto?.toLowerCase() ?? ''
  const coincide = `${playera.nombre} ${playera.descripcion}`.toLowerCase().includes(texto) &&
    playera.variantes.some((v) => igual(consulta.color, v.color) && igual(consulta.talla, v.talla) && (v.precioMxn ?? 0) >= (min ?? 0) && (v.precioMxn ?? 0) <= (max ?? Infinity))
  // shortcut: con una sola playera `orden` solo se valida; ordenar cuando el mock tenga más.
  const todas: Esquemas['PlayeraResumenDto'][] = coincide ? [{ slug: playera.slug, nombre: playera.nombre, imagenUrl: arte, precioDesdeMxn: 439, colores }] : []
  return { pagina: { elementos: todas.slice((pagina - 1) * tamano, pagina * tamano), pagina, tamano, total: todas.length } }
}
