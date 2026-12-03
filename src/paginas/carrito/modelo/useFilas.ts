import { computed, onScopeDispose, shallowReactive, watch } from 'vue'
import { crearClienteApi } from '@/compartido/api'
import type { ClaveLinea, Etiquetas, LineaCarrito, Linea, useCarrito } from '@/entidades/carrito'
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
const sinNombre = 'Playera sin nombre disponible'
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

/** Filas para pintar. Con sesión salen del servidor; sin ella, del catálogo (los precios, nunca de lo guardado). */
export function useFilas(carrito: ReturnType<typeof useCarrito>) {
  /** `null` = la playera ya no existe; ausente = aún sin datos (cargando o sin conexión). */
  const catalogo = shallowReactive(new Map<string, Playera | null>())
  const enVuelo = new Set<string>()
  async function pedir() {
    // Sin sesión se piden todas (por el precio); con sesión, solo las sueltas a las que les faltan etiquetas.
    const sueltas: (ClaveLinea & Etiquetas)[] = [...carrito.pendientes, ...carrito.omitidas]
    const sinDatos = carrito.modo === 'local' ? carrito.lineas : sueltas.filter((l) => !(l.nombre && l.color && l.talla))
    const faltan = new Set(sinDatos.map((l) => l.disenoSlug).filter((s) => !catalogo.has(s) && !enVuelo.has(s)))
    await Promise.all([...faltan].map(async (slug) => {
      enVuelo.add(slug)
      const r = await obtenerPlayera(crearClienteApi(), slug)
      enVuelo.delete(slug)
      if (r.ok) catalogo.set(slug, r.data)
      else if (r.estado === 404) catalogo.set(slug, null)
    }))
  }
  watch(() => [carrito.modo, carrito.lineas, carrito.pendientes, carrito.omitidas] as const, () => void pedir(), { immediate: true })
  const alVolverLaRed = () => void Promise.all([pedir(), carrito.cargar()])
  window.addEventListener('online', alVolverLaRed)
  onScopeDispose(() => window.removeEventListener('online', alVolverLaRed))

  function delCatalogo(l: Linea): Fila {
    const p = catalogo.get(l.disenoSlug)
    const v = p?.variantes.find((x) => x.varianteId === l.varianteId)
    const guardada = [l.color, l.talla && `talla ${l.talla}`].filter(Boolean).join(', ')
    const nombre = p?.nombre ?? l.nombre ?? sinNombre
    if (p === undefined) return { linea: l, nombre, variante: guardada, precio: `Precio: ${porConfirmar}` }
    if (!p || !v) return { linea: l, nombre, variante: guardada, precio: '', aviso: noDisponible }
    return {
      linea: l,
      nombre: p.nombre,
      variante: `${v.color}, talla ${v.talla}`,
      precio: `${formatearPrecio(v.precioMxn)} c/u · ${porConfirmar}`,
      aviso: v.disponible ? undefined : noDisponible,
    }
  }

  /** Nombre legible de una línea suelta (pendiente u omitida): etiquetas guardadas, catálogo o genérico. */
  function nombrar(l: ClaveLinea & Etiquetas) {
    const p = catalogo.get(l.disenoSlug)
    const v = p?.variantes.find((x) => x.varianteId === l.varianteId)
    const talla = l.talla ?? v?.talla
    return [l.nombre ?? p?.nombre ?? sinNombre, l.color ?? v?.color, talla && `talla ${talla}`].filter(Boolean).join(', ')
  }

  const filas = computed(() =>
    (carrito.modo === 'servidor' ? (carrito.servidor?.lineas ?? []).map(delServidor) : carrito.lineas.map(delCatalogo)).map((f) => ({
      ...f,
      id: clave(f.linea),
      etiqueta: [f.nombre, f.variante].filter(Boolean).join(', '),
    })))
  return { filas, nombrar }
}
