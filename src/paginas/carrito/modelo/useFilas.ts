import { computed, onScopeDispose, shallowReactive, watch } from 'vue'
import { crearClienteApi } from '@/compartido/api'
import type { LineaCarrito, Linea, useCarrito } from '@/entidades/carrito'
import { formatearPrecio, obtenerPlayera, type Playera } from '@/entidades/producto'

export interface Fila {
  linea: Linea
  nombre: string
  variante: string
  precio: string
  aviso?: string
}
const porConfirmar = 'se confirma al iniciar sesión'
const noDisponible = 'Ya no está disponible. Quítala del carrito.'
const clave = (l: Linea) => `${l.disenoSlug}/${l.varianteId}`

function delServidor(l: LineaCarrito): Fila {
  return {
    linea: l,
    nombre: l.disenoNombre,
    variante: `${l.color}, talla ${l.talla}`,
    precio: `${formatearPrecio(l.precioUnitarioMxn)} c/u · Subtotal ${formatearPrecio(l.subtotalMxn)}`,
    aviso: l.disponible ? undefined : noDisponible,
  }
}

/** Filas para pintar. Con sesión salen del servidor; sin ella, del catálogo (nunca de lo guardado). */
export function useFilas(carrito: ReturnType<typeof useCarrito>) {
  /** `null` = la playera ya no existe; ausente = aún sin datos (cargando o sin conexión). */
  const catalogo = shallowReactive(new Map<string, Playera | null>())
  const enVuelo = new Set<string>()
  async function pedir() {
    if (carrito.modo !== 'local') return
    const faltan = new Set(carrito.lineas.map((l) => l.disenoSlug).filter((s) => !catalogo.has(s) && !enVuelo.has(s)))
    await Promise.all([...faltan].map(async (slug) => {
      enVuelo.add(slug)
      const r = await obtenerPlayera(crearClienteApi(), slug)
      enVuelo.delete(slug)
      if (r.ok) catalogo.set(slug, r.data)
      else if (r.estado === 404) catalogo.set(slug, null)
    }))
  }
  watch(() => [carrito.modo, carrito.lineas] as const, () => void pedir(), { immediate: true })
  const alVolverLaRed = () => void Promise.all([pedir(), carrito.cargar()])
  window.addEventListener('online', alVolverLaRed)
  onScopeDispose(() => window.removeEventListener('online', alVolverLaRed))

  function delCatalogo(l: Linea): Fila {
    const p = catalogo.get(l.disenoSlug)
    const v = p?.variantes.find((x) => x.varianteId === l.varianteId)
    if (p === undefined) return { linea: l, nombre: l.disenoSlug, variante: '', precio: `Precio: ${porConfirmar}` }
    if (!p || !v) return { linea: l, nombre: p?.nombre ?? l.disenoSlug, variante: '', precio: '', aviso: noDisponible }
    return {
      linea: l,
      nombre: p.nombre,
      variante: `${v.color}, talla ${v.talla}`,
      precio: `${formatearPrecio(v.precioMxn)} c/u · ${porConfirmar}`,
      aviso: v.disponible ? undefined : noDisponible,
    }
  }

  return computed(() =>
    (carrito.modo === 'servidor' ? (carrito.servidor?.lineas ?? []).map(delServidor) : carrito.lineas.map(delCatalogo)).map((f) => ({
      ...f,
      id: clave(f.linea),
      etiqueta: [f.nombre, f.variante].filter(Boolean).join(', '),
    })))
}
