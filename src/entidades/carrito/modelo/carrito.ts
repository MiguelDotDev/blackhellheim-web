import { defineStore } from 'pinia'
import { computed, onScopeDispose, ref, shallowRef } from 'vue'
import { crearCarritoLocal } from '../api/local'
import { cantidadValida, MAX_CANTIDAD, MAX_LINEAS, misma, type ClaveLinea, type Linea } from './lineas'

export type ResultadoCarrito = { ok: true } | { ok: false; mensaje: string }
const bien: ResultadoCarrito = { ok: true }
const mal = (mensaje: string): ResultadoCarrito => ({ ok: false, mensaje })
const topeCantidad = `La cantidad va de 1 a ${MAX_CANTIDAD} por playera.`
const topeLineas = `El carrito admite ${MAX_LINEAS} playeras distintas.`

export const useCarrito = defineStore('carrito', () => {
  const local = crearCarritoLocal()
  const locales = shallowRef<Linea[]>([])
  const persistente = ref(true)
  const lineas = computed(() => locales.value)
  const cuantas = computed(() => lineas.value.length)

  // Una operación a la vez, en el orden en que se pidieron.
  let cola: Promise<unknown> = Promise.resolve()
  function enCola<T>(tarea: () => Promise<T>) {
    const p = cola.then(tarea)
    cola = p.catch(() => undefined)
    return p
  }

  const canal = typeof BroadcastChannel === 'function' ? new BroadcastChannel('bhh-carrito') : undefined
  function adoptar(r: { lineas: Linea[]; persistente: boolean }) {
    locales.value = r.lineas
    persistente.value = r.persistente
  }
  const cargar = () => enCola(async () => adoptar(await local.leer()))
  if (canal) canal.onmessage = () => void cargar()
  onScopeDispose(() => canal?.close())

  /** `cambio` devuelve las líneas nuevas o el motivo por el que no se puede. */
  async function mutarLocal(cambio: (l: Linea[]) => Linea[] | string): Promise<ResultadoCarrito> {
    let motivo = ''
    adoptar(await local.mutar((actuales) => {
      const r = cambio(actuales)
      if (typeof r !== 'string') return r
      motivo = r
      return actuales
    }))
    if (motivo) return mal(motivo)
    canal?.postMessage('cambio')
    return bien
  }

  return {
    lineas, cuantas, persistente, cargar,
    agregar: ({ disenoSlug, varianteId }: ClaveLinea, cantidad = 1) =>
      enCola(() => mutarLocal((actuales) => {
        const nueva = { disenoSlug, varianteId, cantidad }
        const previa = actuales.find((l) => misma(l, nueva))
        if (!previa) return actuales.length >= MAX_LINEAS ? topeLineas : [...actuales, { ...nueva, cantidad: Math.min(cantidad, MAX_CANTIDAD) }]
        if (Number(previa.cantidad) >= MAX_CANTIDAD) return topeCantidad
        return actuales.map((l) => (l === previa ? { ...l, cantidad: Math.min(Number(l.cantidad) + cantidad, MAX_CANTIDAD) } : l))
      })),
    cambiarCantidad: (linea: ClaveLinea, cantidad: number) =>
      enCola(async () => (cantidadValida(cantidad) ? mutarLocal((a) => a.map((l) => (misma(l, linea) ? { ...l, cantidad } : l))) : mal(topeCantidad))),
    quitar: (linea: ClaveLinea) => enCola(() => mutarLocal((a) => a.filter((l) => !misma(l, linea)))),
    vaciar: () => enCola(() => mutarLocal(() => [])),
  }
})
