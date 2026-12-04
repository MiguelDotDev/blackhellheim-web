// Copias de datos públicos para verlos sin conexión (HU-39). Nada de sesión ni de pedidos aquí.
const BD = 'bhh-sin-conexion'
const ALMACEN = 'catalogo'

export interface Guardado<T> {
  id: string
  /** Momento en que se recibió del API (ms). */
  guardadoEn: number
  dato: T
}

const limpiar = <T>(v: unknown): Guardado<T>[] =>
  Array.isArray(v) ? v.filter((r) => typeof r?.id === 'string' && typeof r.guardadoEn === 'number' && typeof r.dato === 'object' && r.dato !== null) : []

const abrir = () =>
  new Promise<IDBDatabase>((listo, fallo) => {
    const p = indexedDB.open(BD, 1)
    p.onupgradeneeded = () => p.result.createObjectStore(ALMACEN)
    p.onsuccess = () => listo(p.result)
    p.onerror = () => fallo(p.error)
  })

/** Lee y, si hay `cambio`, escribe en la misma transacción. Si el almacenamiento falla, devuelve vacío. */
async function transaccion<T>(clave: string, cambio?: (r: Guardado<T>[]) => Guardado<T>[]) {
  try {
    const bd = await abrir()
    try {
      return await new Promise<Guardado<T>[]>((listo, fallo) => {
        const t = bd.transaction(ALMACEN, cambio ? 'readwrite' : 'readonly')
        const almacen = t.objectStore(ALMACEN)
        const lectura = almacen.get(clave)
        let registros: Guardado<T>[] = []
        lectura.onsuccess = () => {
          registros = limpiar<T>(lectura.result)
          if (!cambio) return
          try {
            almacen.put((registros = cambio(registros)), clave)
          } catch (e) {
            fallo(e)
          }
        }
        t.oncomplete = () => listo(registros)
        t.onerror = t.onabort = () => fallo(t.error)
      })
    } finally {
      bd.close()
    }
  } catch {
    return []
  }
}

/** Lista con límite: lo recién visto va delante y lo visto hace más tiempo se descarta. */
export function crearAlmacenLocal<T extends object>(clave: string, maximo: number) {
  return {
    leer: () => transaccion<T>(clave),
    async guardar(nuevos: [id: string, dato: T][]) {
      const guardadoEn = Date.now()
      const entran = nuevos.map(([id, dato]) => ({ id, guardadoEn, dato }))
      const ids = new Set(entran.map((r) => r.id))
      await transaccion<T>(clave, (r) => [...entran, ...r.filter((x) => !ids.has(x.id))].slice(0, maximo))
    },
    async borrar(id: string) {
      await transaccion<T>(clave, (r) => r.filter((x) => x.id !== id))
    },
  }
}
