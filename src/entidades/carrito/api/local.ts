import { limpiar, type Linea } from '../modelo/lineas'

const BD = 'bhh-carrito'
const ALMACEN = 'carrito'
const CLAVE = 'lineas'

const abrir = () =>
  new Promise<IDBDatabase>((listo, fallo) => {
    const p = indexedDB.open(BD, 1)
    p.onupgradeneeded = () => p.result.createObjectStore(ALMACEN)
    p.onsuccess = () => listo(p.result)
    p.onerror = () => fallo(p.error)
  })

/** Lee y, si hay `cambio`, escribe en la misma transacción: dos pestañas no se pisan. */
async function transaccion(cambio?: (l: Linea[]) => Linea[]) {
  const bd = await abrir()
  try {
    return await new Promise<Linea[]>((listo, fallo) => {
      const t = bd.transaction(ALMACEN, cambio ? 'readwrite' : 'readonly')
      const almacen = t.objectStore(ALMACEN)
      const lectura = almacen.get(CLAVE)
      let lineas: Linea[] = []
      lectura.onsuccess = () => {
        lineas = limpiar(lectura.result)
        if (cambio) {
          lineas = limpiar(cambio(lineas))
          almacen.put(lineas, CLAVE)
        }
      }
      t.oncomplete = () => listo(lineas)
      t.onerror = t.onabort = () => fallo(t.error)
    })
  } finally {
    bd.close()
  }
}

/** Carrito del navegador en IndexedDB. Si no se puede usar (modo privado, cuota), sigue en memoria. */
export function crearCarritoLocal() {
  let copia: Linea[] = []
  let persistente = true
  async function usar(cambio?: (l: Linea[]) => Linea[]) {
    if (persistente) {
      try {
        copia = await transaccion(cambio)
        return { lineas: copia, persistente }
      } catch {
        persistente = false
      }
    }
    if (cambio) copia = limpiar(cambio(copia))
    return { lineas: copia, persistente }
  }
  return { leer: () => usar(), mutar: (cambio: (l: Linea[]) => Linea[]) => usar(cambio) }
}
