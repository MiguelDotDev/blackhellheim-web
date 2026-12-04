import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useCarrito } from '@/entidades/carrito'
import { useSesion } from '@/entidades/sesion'
import { a, asentar, conSesion, domicilio, fallos, llenar, montar, peticiones, preparar } from './ayudas'

beforeEach(preparar)
afterEach(() => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})
const creaciones = () => peticiones.filter((p) => p.clave === 'POST /pedidos')
const claves = () => creaciones().map((p) => p.idempotencia)
const sinConfirmar = 'No pudimos confirmar si se creó tu pedido. Vuelve a intentarlo; si ya existe, usaremos el mismo.'
type W = Awaited<ReturnType<typeof montar>>['w']
async function hastaEnvio() {
  await conSesion()
  const m = await montar()
  await llenar(m.w)
  return m
}
async function pedir(w: W, metodo: string | null = 'STANDARD') {
  if (metodo) await w.get(`input[value="${metodo}"]`).setValue()
  await w.get('[data-crear-pedido]').trigger('click')
  await asentar()
}

describe('checkout: pedido y resumen', () => {
  it('sin método elegido: error asociado, foco en las opciones y sin pedido', async () => {
    const { w } = await hastaEnvio()
    await pedir(w, null)
    expect(creaciones()).toHaveLength(0)
    const grupo = w.get('fieldset')
    expect(w.get(`#${grupo.attributes('aria-describedby')}`).text()).toContain('Elige un método de envío')
    expect(document.activeElement).toBe(w.get('input[type="radio"]').element)
  })
  it('crea el pedido sin precios y muestra el resumen del servidor', async () => {
    const { w } = await hastaEnvio()
    await pedir(w)
    expect(creaciones()[0].cuerpo).toEqual({ domicilio, lineas: [{ ...a, cantidad: 1 }], metodoEnvioId: 'STANDARD' })
    expect(claves()[0]).toMatch(/^.{1,64}$/)
    const resumen = w.get('[data-resumen-pedido]').text()
    for (const parte of ['Playera de Prueba Colorida', 'Subtotal', 'Envío estándar', '$258.00', 'Total']) expect(resumen).toContain(parte)
    expect(document.activeElement?.textContent?.trim()).toBe('Resumen del pedido')
    expect(w.get('[role="status"]').text()).toBe('Pedido creado.')
    expect(w.get('[data-pagar]').attributes('aria-disabled')).toBe('false')
    expect(useCarrito().cuantas).toBe(0)
    expect(peticiones.slice(peticiones.indexOf(creaciones()[0]) + 1).every((p) => p.clave === 'GET /carrito')).toBe(true)
  })
  it('el total es el del servidor, aunque no cuadre con las partes', async () => {
    const real = globalThis.fetch
    vi.stubGlobal('fetch', async (r: Request) => {
      const res = await real(r)
      return r.url.endsWith('/pedidos') ? Response.json({ ...(await res.json()), totalMxn: 999.99 }, { status: 201 }) : res
    })
    const { w } = await hastaEnvio()
    await pedir(w)
    expect(w.get('[data-total]').text()).toContain('$999.99')
  })
  it('doble clic: un solo pedido', async () => {
    const { w } = await hastaEnvio()
    await w.get('input[value="STANDARD"]').setValue()
    const boton = w.get('[data-crear-pedido]')
    void boton.trigger('click')
    await boton.trigger('click')
    await asentar()
    expect(creaciones()).toHaveLength(1)
  })
  it('respuesta perdida: con el carrito ya vacío, se reintenta con la misma clave y líneas', async () => {
    const primero = await hastaEnvio()
    fallos.de = (c) => (c === 'POST /pedidos' ? 'red' : undefined)
    await pedir(primero.w)
    expect(primero.w.get('[data-fallo-envio]').text()).toBe(`⚠ ${sinConfirmar}`)
    // El estado se vuelve a leer: el contador refleja el carrito real del servidor.
    expect(useCarrito().cuantas).toBe(0)
    expect(primero.w.find('[data-crear-pedido]').exists()).toBe(true)
    fallos.de = undefined
    primero.w.unmount()
    const { w, enrutador } = await montar()
    expect(enrutador.currentRoute.value.name).toBe('checkout')
    await pedir(w, null)
    expect(claves()[1]).toBe(claves()[0])
    expect(creaciones()[1].cuerpo).toEqual(creaciones()[0].cuerpo)
    expect(w.find('[data-resumen-pedido]').exists()).toBe(true)
  })
  it('misma clave con el mismo contenido; nueva si cambian el envío o el domicilio', async () => {
    const { w } = await hastaEnvio()
    await pedir(w)
    await w.get('[data-cambiar-envio]').trigger('click')
    await asentar()
    expect(w.find('[data-resumen-pedido]').exists()).toBe(false)
    await pedir(w, null)
    expect(claves()[1]).toBe(claves()[0])
    await w.get('[data-cambiar-envio]').trigger('click')
    await asentar()
    await pedir(w, 'STANDARD_CARBON_OFFSET')
    expect(claves()[2]).not.toBe(claves()[1])
    await w.get('[data-cambiar-domicilio]').trigger('click')
    await llenar(w, { calle: 'Dos 2, Centro' })
    await pedir(w, null)
    expect(claves()[3]).not.toBe(claves()[2])
  })
  it('si el carrito vuelve a tener playeras, descarta el resumen y usa clave nueva', async () => {
    const { w } = await hastaEnvio()
    await pedir(w)
    await useCarrito().agregar(a)
    await asentar()
    expect(w.find('[data-resumen-pedido]').exists()).toBe(false)
    await pedir(w, null)
    expect(claves()[1]).not.toBe(claves()[0])
  })
  it('al volver a /checkout sigue el resumen; al cerrar sesión se borra', async () => {
    const primero = await hastaEnvio()
    await pedir(primero.w)
    primero.w.unmount()
    const { w, enrutador } = await montar()
    expect(enrutador.currentRoute.value.name).toBe('checkout')
    expect(w.find('[data-resumen-pedido]').exists()).toBe(true)
    w.unmount()
    await useSesion().cerrarSesion()
    await asentar()
    await useCarrito().desconectar()
    await conSesion(0)
    expect((await montar()).enrutador.currentRoute.value.name).toBe('catalogo')
  })
  it.each([
    [400, 'Revisa las líneas.'], [409, 'Esa clave ya se usó.'], [502, 'Proveedor caído.'], [503, 'Proveedor saturado.'], [504, 'Proveedor lento.'],
  ])('%i: muestra el detail con foco sin afirmar nada del carrito', async (estado, detail) => {
    const real = globalThis.fetch
    let fallar = true
    vi.stubGlobal('fetch', async (r: Request) => {
      if (!r.url.endsWith('/pedidos') || !fallar) return real(r)
      peticiones.push({ clave: 'POST /pedidos', ruta: '/pedidos', cuerpo: undefined, idempotencia: r.headers.get('idempotency-key')! })
      return Response.json({ detail }, { status: estado })
    })
    const { w } = await hastaEnvio()
    await pedir(w)
    const aviso = w.get('[data-fallo-envio]')
    expect(aviso.text()).toContain(detail)
    expect(aviso.text().includes(sinConfirmar)).toBe(estado >= 500)
    // Un intento anterior pudo vaciar el carrito: el texto propio no afirma nada sobre él.
    expect(aviso.text()).not.toContain('carrito')
    expect(peticiones.at(-1)!.clave).toBe(estado >= 500 ? 'GET /carrito' : 'POST /pedidos')
    expect(document.activeElement).toBe(aviso.element)
    expect(useCarrito().cuantas).toBe(1)
    expect(w.find('[data-resumen-pedido]').exists()).toBe(false)
    fallar = false
    await pedir(w, null)
    expect(claves()[1] === claves()[0]).toBe(estado !== 409)
    expect(w.find('[data-resumen-pedido]').exists()).toBe(true)
  })
  it('tras una respuesta perdida que vació el carrito, un 400 al recotizar no promete conservarlo', async () => {
    const { w } = await hastaEnvio()
    fallos.de = (c) => (c === 'POST /pedidos' ? 'red' : undefined)
    await pedir(w)
    expect(useCarrito().cuantas).toBe(0)
    const real = globalThis.fetch
    vi.stubGlobal('fetch', async (r: Request) => (r.url.endsWith('/envios/cotizar') ? Response.json({ detail: 'No válido.' }, { status: 400 }) : real(r)))
    await w.get('[data-cambiar-domicilio]').trigger('click')
    await llenar(w, { calle: 'Dos 2, Centro' })
    expect(w.get('[data-fallo-envio]').text()).toContain('No válido.')
    expect(w.get('[data-fallo-envio]').text()).not.toContain('carrito')
  })
  it('un 400 de domicilio vuelve al formulario; uno del método obliga a recotizar', async () => {
    const real = globalThis.fetch
    let errores: Record<string, string[]> = { metodoEnvioId: ['Ese método ya no está.'] }
    vi.stubGlobal('fetch', async (r: Request) => (r.url.endsWith('/pedidos') ? Response.json({ detail: 'No válido.', errores }, { status: 400 }) : real(r)))
    const { w } = await hastaEnvio()
    await pedir(w)
    expect(w.find('input[type="radio"]').exists()).toBe(false)
    await w.get('[data-recotizar]').trigger('click')
    await asentar()
    errores = { 'domicilio.estado': ['Ese estado no existe.'] }
    await pedir(w)
    expect(w.get('form[data-domicilio]').text()).toContain('Ese estado no existe.')
  })
  it.each([400, 404, 409, 422])('respuesta perdida y %i al reintentar: conserva las líneas y muestra el motivo', async (estado) => {
    const primero = await hastaEnvio()
    fallos.de = (c) => (c === 'POST /pedidos' ? 'red' : undefined)
    await pedir(primero.w)
    expect(useCarrito().cuantas).toBe(0)
    fallos.de = undefined
    const real = globalThis.fetch
    vi.stubGlobal('fetch', async (r: Request) => (r.url.endsWith('/pedidos') ? Response.json({ detail: 'Motivo del rechazo.' }, { status: estado }) : real(r)))
    await pedir(primero.w, null)
    expect(primero.w.text()).not.toContain('Tu carrito está vacío')
    expect(primero.w.get('[data-fallo-envio]').text()).toBe('⚠ Motivo del rechazo.')
    // También al volver a entrar: el carrito ya está vacío y las líneas siguen en memoria.
    primero.w.unmount()
    const { w, enrutador } = await montar()
    expect(enrutador.currentRoute.value.name).toBe('checkout')
    expect(w.find('[data-crear-pedido]').exists()).toBe(true)
  })
  it('respuesta perdida sin poder releer el carrito y 400 al reintentar: no termina en «carrito vacío»', async () => {
    const primero = await hastaEnvio()
    // Se pierden la respuesta y la relectura del carrito: la copia local queda atrasada.
    fallos.de = (c) => (c === 'POST /pedidos' || c === 'GET /carrito' ? 'red' : undefined)
    await pedir(primero.w)
    fallos.de = undefined
    const real = globalThis.fetch
    vi.stubGlobal('fetch', async (r: Request) => (r.url.endsWith('/pedidos') ? Response.json({ detail: 'Motivo del rechazo.' }, { status: 400 }) : real(r)))
    await pedir(primero.w, null)
    expect(primero.w.text()).not.toContain('Tu carrito está vacío')
    expect(primero.w.get('[data-fallo-envio]').text()).toBe('⚠ Motivo del rechazo.')
    primero.w.unmount()
    const { w, enrutador } = await montar()
    expect(enrutador.currentRoute.value.name).toBe('checkout')
    expect(w.find('[data-crear-pedido]').exists()).toBe(true)
  })
})

describe('checkout: 409 al reintentar', () => {
  const aviso = '[data-revisar-pedidos]'
  it('sugiere revisar Mis pedidos en una región status que no toma el foco', async () => {
    const { w } = await hastaEnvio()
    fallos.de = (c) => (c === 'POST /pedidos' ? 'red' : undefined)
    await pedir(w)
    expect(w.get(aviso).text()).toBe('')
    const real = globalThis.fetch
    vi.stubGlobal('fetch', async (r: Request) => (r.method === 'POST' && r.url.endsWith('/pedidos') ? Response.json({ detail: 'Conflicto.' }, { status: 409 }) : real(r)))
    fallos.de = undefined
    await pedir(w, null)
    expect(w.get(aviso).attributes('role')).toBe('status')
    expect(w.get(aviso).text()).toMatch(/Antes de reintentar, revisa\s+Mis pedidos/)
    expect(w.get(`${aviso} a`).attributes('href')).toBe('/pedidos')
    expect(w.get(aviso).element.contains(document.activeElement)).toBe(false)
  })
  it('un 409 en el primer intento no lo muestra', async () => {
    const { w } = await hastaEnvio()
    const real = globalThis.fetch
    vi.stubGlobal('fetch', async (r: Request) => (r.method === 'POST' && r.url.endsWith('/pedidos') ? Response.json({ detail: 'Conflicto.' }, { status: 409 }) : real(r)))
    await pedir(w)
    expect(w.get(aviso).text()).toBe('')
  })
})
