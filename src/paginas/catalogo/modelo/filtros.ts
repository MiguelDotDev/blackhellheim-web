import type { LocationQuery } from 'vue-router'
import type { FiltrosCatalogo } from '@/entidades/producto'

export const CAMPOS = ['texto', 'color', 'talla', 'precioMin', 'precioMax', 'orden'] as const

const texto = (v: LocationQuery[string]) => (typeof v === 'string' && v.trim() ? v.trim() : undefined)
const numero = (v: LocationQuery[string]) => {
  const n = Number(texto(v) ?? Number.NaN)
  return Number.isFinite(n) ? n : undefined
}

/** La dirección es la fuente de los filtros; los rangos los valida el backend. */
export function filtrosDeConsulta(q: LocationQuery): FiltrosCatalogo {
  const pagina = numero(q.pagina)
  return {
    texto: texto(q.texto),
    color: texto(q.color),
    talla: texto(q.talla),
    precioMin: numero(q.precioMin),
    precioMax: numero(q.precioMax),
    orden: texto(q.orden),
    pagina: pagina !== undefined && Number.isInteger(pagina) ? pagina : undefined,
  }
}
