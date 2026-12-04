import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { crearAlmacenLocal } from './almacen-local'

beforeEach(() => vi.stubGlobal('indexedDB', new IDBFactory()))
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
const nuevo = () => crearAlmacenLocal<{ n: string }>('prueba', 3)

describe('almacén local', () => {
  it('guarda con la fecha en que se vio y lo lee otra instancia', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: 1000 })
    await nuevo().guardar([['a', { n: 'A' }]])
    expect(await nuevo().leer()).toEqual([{ id: 'a', guardadoEn: 1000, dato: { n: 'A' } }])
  })
  it('respeta el límite: descarta lo visto hace más tiempo y refresca lo repetido', async () => {
    const a = nuevo()
    await a.guardar([['1', { n: '1' }], ['2', { n: '2' }], ['3', { n: '3' }]])
    await a.guardar([['1', { n: 'uno' }], ['4', { n: '4' }]])
    expect((await a.leer()).map((r) => r.dato.n)).toEqual(['uno', '4', '2'])
  })
  it('borra por id', async () => {
    const a = nuevo()
    await a.guardar([['1', { n: '1' }], ['2', { n: '2' }]])
    await a.borrar('1')
    expect((await a.leer()).map((r) => r.id)).toEqual(['2'])
  })
  it('ignora basura guardada', async () => {
    const a = nuevo()
    await a.guardar([['1', { n: '1' }]])
    await new Promise<void>((listo) => {
      const p = indexedDB.open('bhh-sin-conexion')
      p.onsuccess = () => {
        const t = p.result.transaction('catalogo', 'readwrite')
        t.objectStore('catalogo').put([null, 3, { id: 'x' }, { id: 'y', guardadoEn: 1, dato: { n: 'Y' } }], 'prueba')
        t.oncomplete = () => { p.result.close(); listo() }
      }
    })
    expect((await a.leer()).map((r) => r.id)).toEqual(['y'])
  })
  it('sin IndexedDB o con la cuota llena no lanza', async () => {
    vi.stubGlobal('indexedDB', { open: () => { throw new Error('bloqueada') } })
    await expect(nuevo().guardar([['1', { n: '1' }]])).resolves.toBeUndefined()
    await expect(nuevo().borrar('1')).resolves.toBeUndefined()
    expect(await nuevo().leer()).toEqual([])
    vi.stubGlobal('indexedDB', new IDBFactory())
    await nuevo().guardar([['1', { n: '1' }]])
    const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => { throw new DOMException('llena', 'QuotaExceededError') })
    await expect(nuevo().guardar([['2', { n: '2' }]])).resolves.toBeUndefined()
    put.mockRestore()
  })
})
