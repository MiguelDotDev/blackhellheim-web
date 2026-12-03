import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useCarrito } from '..'

const a = { disenoSlug: 'uno', varianteId: 'v1' }
const b = { disenoSlug: 'dos', varianteId: 'v1' }
/** Simula abrir la web de nuevo: Pinia limpia, mismo navegador. */
async function abrir() {
  setActivePinia(createPinia())
  const c = useCarrito()
  await c.cargar()
  return c
}
const guardado = () =>
  new Promise<unknown>((listo) => {
    const abrirBd = indexedDB.open('bhh-carrito')
    abrirBd.onsuccess = () => {
      const p = abrirBd.result.transaction('carrito').objectStore('carrito').get('lineas')
      p.onsuccess = () => (abrirBd.result.close(), listo(p.result))
    }
  })

beforeEach(() => vi.stubGlobal('indexedDB', new IDBFactory()))
afterEach(() => vi.unstubAllGlobals())

describe('carrito local', () => {
  it('SC-001: agrega y sobrevive a una recarga', async () => {
    const c = await abrir()
    expect(await c.agregar(a)).toEqual({ ok: true })
    expect((await abrir()).lineas).toEqual([{ ...a, cantidad: 1 }])
  })
  it('diseño y variante identifican la línea; las cantidades suman hasta 10', async () => {
    const c = await abrir()
    await c.agregar(a, 9)
    await c.agregar(b)
    expect(await c.agregar(a, 5)).toEqual({ ok: true })
    expect(c.lineas.map((l) => l.cantidad)).toEqual([10, 1])
    expect(await c.agregar(a)).toMatchObject({ ok: false, mensaje: expect.stringContaining('10') })
    expect(c.cuantas).toBe(2)
  })
  it('cambia cantidad solo de 1 a 10, quita y vacía', async () => {
    const c = await abrir()
    await c.agregar(a)
    await c.agregar(b)
    await c.cambiarCantidad(a, 4)
    for (const mala of [0, 11, 1.5]) expect((await c.cambiarCantidad(a, mala)).ok).toBe(false)
    expect(c.lineas[0].cantidad).toBe(4)
    await c.quitar(a)
    expect((await abrir()).lineas).toEqual([{ ...b, cantidad: 1 }])
    await useCarrito().vaciar()
    expect((await abrir()).lineas).toEqual([])
  })
  it('admite como máximo 20 líneas', async () => {
    const c = await abrir()
    for (let i = 0; i < 20; i++) await c.agregar({ disenoSlug: `d${i}`, varianteId: 'v' })
    expect(await c.agregar(a)).toMatchObject({ ok: false, mensaje: expect.stringContaining('20') })
    expect(c.cuantas).toBe(20)
  })
  it('SC-003: solo guarda diseño, variante y cantidad', async () => {
    const c = await abrir()
    await c.agregar({ ...a, precioMxn: 439 } as typeof a)
    expect(await guardado()).toEqual([{ ...a, cantidad: 1 }])
  })
  it('descarta datos guardados que no son líneas válidas', async () => {
    await (await abrir()).agregar(a)
    await new Promise<void>((listo) => {
      const p = indexedDB.open('bhh-carrito')
      p.onsuccess = () => {
        const t = p.result.transaction('carrito', 'readwrite')
        t.objectStore('carrito').put([null, { disenoSlug: 'x', varianteId: 'y', cantidad: 99 }, { ...b, cantidad: 2, precioMxn: 1 }], 'lineas')
        t.oncomplete = () => (p.result.close(), listo())
      }
    })
    expect((await abrir()).lineas).toEqual([{ ...b, cantidad: 2 }])
  })
  it('dos agregados simultáneos no se pisan', async () => {
    const c = await abrir()
    await Promise.all([c.agregar(a), c.agregar(a), c.agregar(b)])
    expect((await abrir()).lineas.map((l) => l.cantidad)).toEqual([2, 1])
  })
  it('sin almacenamiento vive en memoria y lo indica', async () => {
    vi.stubGlobal('indexedDB', undefined)
    const c = await abrir()
    expect(await c.agregar(a)).toEqual({ ok: true })
    expect(c.lineas).toHaveLength(1)
    expect(c.persistente).toBe(false)
  })
  it('FR-006: otra pestaña ve los cambios', async () => {
    const una = await abrir()
    const otra = await abrir()
    await una.agregar(a)
    await vi.waitFor(() => expect(otra.lineas).toHaveLength(1))
    await flushPromises()
    una.$dispose()
    otra.$dispose()
  })
})
