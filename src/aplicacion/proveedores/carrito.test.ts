import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { playera } from '../../../mock/catalogo.ts'
import { reiniciarMock, responder } from '../../../mock/respuestas.ts'
import { useCarrito } from '@/entidades/carrito'
import { useSesion } from '@/entidades/sesion'
import { conectarCarrito } from './carrito'

const slug = playera.slug
const [v1, v2] = playera.variantes.map((v) => v.varianteId)
const a = { disenoSlug: slug, varianteId: v1 }
const sinServidor = 'No pudimos confirmar la operación con el servidor. Revisa tu carrito antes de volver a intentarlo.'
const ana = { correo: 'ana@ejemplo.com', contrasena: 'secreta123' }

let cookie = ''
let peticiones: string[] = []
/** Permite romper o retener una ruta concreta. */
let interceptar: (clave: string) => Promise<Response | undefined> | undefined = () => undefined

async function red(r: Request) {
  const ruta = new URL(r.url).pathname
  const clave = `${r.method} ${ruta}`
  peticiones.push(clave)
  const cortada = await interceptar(clave)
  if (cortada) return cortada
  const res = responder(r.method, ruta, {
    cuerpo: r.body ? await r.json() : undefined,
    cabeceras: { cookie, authorization: r.headers.get('authorization') ?? undefined },
  })
  const sc = res.cabeceras?.['set-cookie']
  if (sc) cookie = sc.split(';')[0]
  return new Response(res.cuerpo ? JSON.stringify(res.cuerpo) : null, { status: res.estado, headers: { 'content-type': 'application/json' } })
}
const fusiones = () => peticiones.filter((p) => p === 'POST /carrito/fusionar').length
const asentar = async () => {
  for (let i = 0; i < 5; i++) {
    await new Promise((r) => setTimeout(r, 5))
    await flushPromises()
  }
}

async function abrir() {
  setActivePinia(createPinia())
  const sesion = useSesion()
  await sesion.renovar()
  conectarCarrito()
  await asentar()
  return { sesion, carrito: useCarrito() }
}

beforeEach(() => {
  reiniciarMock()
  cookie = ''
  peticiones = []
  interceptar = () => undefined
  vi.stubGlobal('indexedDB', new IDBFactory())
  vi.stubGlobal('BroadcastChannel', undefined)
  vi.stubGlobal('fetch', red)
})
afterEach(() => vi.unstubAllGlobals())

describe('carrito con sesión y fusión', () => {
  it('SC-002: al iniciar sesión fusiona una sola vez, vacía el local y adopta la respuesta', async () => {
    const { sesion, carrito } = await abrir()
    await carrito.agregar(a, 2)
    await sesion.registrar(ana)
    await asentar()
    expect(fusiones()).toBe(1)
    expect(carrito.modo).toBe('servidor')
    expect(carrito.servidor?.lineas[0]).toMatchObject({ ...a, cantidad: 2, subtotalMxn: 878 })
    expect(carrito.pendientes).toEqual([])
  })
  it('variante repetida: decide el servidor; las omitidas se informan con motivo', async () => {
    const { sesion, carrito } = await abrir()
    await sesion.registrar(ana)
    await asentar()
    await carrito.agregar(a, 8)
    await sesion.cerrarSesion()
    await asentar()
    await carrito.agregar(a, 5)
    await carrito.agregar({ disenoSlug: 'retirada', varianteId: v1 })
    await sesion.iniciarSesion(ana)
    await asentar()
    expect(carrito.lineas.map((l) => l.cantidad)).toEqual([10])
    expect(carrito.omitidas).toEqual([{ disenoSlug: 'retirada', varianteId: v1, motivo: expect.any(String) }])
    expect(carrito.pendientes).toEqual([])
  })
  it.each([
    ['503', async () => Response.json({ status: 503, codigo: 'x', detail: 'Sin tipo de cambio.' }, { status: 503 })],
    ['respuesta perdida', () => Promise.reject(new TypeError('sin red'))],
  ])('si la fusión falla (%s) conserva el local, avisa y deja reintentar', async (_, fallo) => {
    const { sesion, carrito } = await abrir()
    await carrito.agregar(a, 2)
    interceptar = (c) => (c === 'POST /carrito/fusionar' ? fallo() : undefined)
    await sesion.registrar(ana)
    await asentar()
    expect(carrito.pendientes).toEqual([{ ...a, cantidad: 2 }])
    expect(carrito.avisoFusion).toContain('se conserva')
    expect(fusiones()).toBe(1)
    interceptar = () => undefined
    await carrito.fusionar()
    expect(carrito.pendientes).toEqual([])
    expect(carrito.avisoFusion).toBe('')
    expect(carrito.lineas.map((l) => l.cantidad)).toEqual([2])
  })
  it.each([502, 503, 504])('F4: un %i sin detail usa el texto de respaldo', async (estado) => {
    const { sesion, carrito } = await abrir()
    await sesion.registrar(ana)
    await asentar()
    interceptar = (c) => (c.startsWith('PUT') ? Promise.resolve(Response.json({ status: estado }, { status: estado })) : undefined)
    expect(await carrito.agregar(a)).toEqual({ ok: false, mensaje: sinServidor })
  })
  it.each([502, 503, 504])('F4: si la fusión falla con un %i sin detail, el aviso usa el texto con sesión', async (estado) => {
    const { sesion, carrito } = await abrir()
    await carrito.agregar(a)
    interceptar = (c) => (c === 'POST /carrito/fusionar' ? Promise.resolve(Response.json({ status: estado }, { status: estado })) : undefined)
    await sesion.registrar(ana)
    await asentar()
    expect(carrito.avisoFusion).toBe(`No pudimos unir el carrito de este navegador con tu cuenta: se conserva aquí. ${sinServidor}`)
  })
  it('sin sesión el carrito local no llama al servidor, así que su caída no produce aviso', async () => {
    const { carrito } = await abrir()
    peticiones = []
    interceptar = () => Promise.resolve(Response.json({ status: 503 }, { status: 503 }))
    expect(await carrito.agregar(a)).toEqual({ ok: true })
    expect(await carrito.cargar()).toEqual({ ok: true })
    expect(peticiones).toEqual([])
    expect(carrito.error).toBe('')
  })
  it('F5: las etiquetas de la línea local no se envían al servidor', async () => {
    const { sesion, carrito } = await abrir()
    await carrito.agregar({ ...a, nombre: 'Cuervo', color: 'Negro', talla: 'M' })
    let enviado: unknown
    vi.stubGlobal('fetch', async (r: Request) => {
      if (r.url.endsWith('/carrito/fusionar')) enviado = await r.clone().json()
      return red(r)
    })
    await sesion.registrar(ana)
    await asentar()
    expect(enviado).toEqual({ lineas: [{ ...a, cantidad: 1 }] })
  })
  it('F6: con sesión, agregar una variante que ya tiene 10 lo dice con nombre y talla', async () => {
    const { sesion, carrito } = await abrir()
    await sesion.registrar(ana)
    await asentar()
    await carrito.agregar(a, 10)
    expect(await carrito.agregar(a)).toEqual({ ok: false, mensaje: `Ya tienes 10 en el carrito: ${playera.nombre}, talla ${playera.variantes[0].talla}.` })
  })
  it('al abrir la web con sesión renovada reintenta lo pendiente', async () => {
    const primera = await abrir()
    await primera.carrito.agregar(a)
    interceptar = (c) => (c === 'POST /carrito/fusionar' ? Promise.reject(new TypeError()) : undefined)
    await primera.sesion.registrar(ana)
    await asentar()
    interceptar = () => undefined
    const { carrito } = await abrir()
    expect(carrito.pendientes).toEqual([])
    expect(carrito.cuantas).toBe(1)
  })
  it('lo pendiente se puede quitar (no bloquea la cuenta)', async () => {
    const { sesion, carrito } = await abrir()
    await carrito.agregar(a)
    interceptar = (c) => (c === 'POST /carrito/fusionar' ? Promise.reject(new TypeError()) : undefined)
    await sesion.registrar(ana)
    await asentar()
    await carrito.quitarPendiente(a)
    expect(carrito.pendientes).toEqual([])
  })
  it('con sesión agrega, cambia, quita y vacía en el servidor', async () => {
    const { sesion, carrito } = await abrir()
    await sesion.registrar(ana)
    await asentar()
    await carrito.agregar(a)
    await carrito.agregar(a)
    expect(carrito.lineas[0].cantidad).toBe(2)
    await carrito.cambiarCantidad(a, 5)
    await carrito.agregar({ disenoSlug: slug, varianteId: v2 })
    await carrito.quitar(a)
    expect(carrito.lineas.map((l) => l.varianteId)).toEqual([v2])
    expect(await carrito.vaciar()).toEqual({ ok: true })
    expect(carrito.lineas).toEqual([])
    expect(peticiones).toContain('DELETE /carrito')
  })
  it('un error del servidor se devuelve con su detalle y no cambia el carrito', async () => {
    const { sesion, carrito } = await abrir()
    await sesion.registrar(ana)
    await asentar()
    interceptar = (c) => (c.startsWith('PUT') ? Promise.resolve(Response.json({ status: 503, codigo: 'x', detail: 'Sin tipo de cambio.' }, { status: 503 })) : undefined)
    expect(await carrito.agregar(a)).toEqual({ ok: false, mensaje: 'Sin tipo de cambio.' })
    expect(carrito.lineas).toEqual([])
  })
  it('al cerrar sesión vuelve a un carrito local vacío, aunque haya una respuesta en vuelo', async () => {
    const { sesion, carrito } = await abrir()
    await sesion.registrar(ana)
    await asentar()
    await carrito.agregar(a)
    let soltar = () => {}
    interceptar = (c) => (c === 'GET /carrito' ? new Promise((r) => (soltar = () => r(undefined))) : undefined)
    const pendiente = carrito.cargar()
    await asentar()
    await sesion.cerrarSesion()
    soltar()
    await pendiente
    await asentar()
    expect(carrito.modo).toBe('local')
    expect(carrito.servidor).toBeUndefined()
    expect(carrito.lineas).toEqual([])
  })
})
