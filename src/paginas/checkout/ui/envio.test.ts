import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useCarrito } from '@/entidades/carrito'
import { a, asentar, conSesion, domicilio, fallos, llenar, montar, peticiones, preparar } from './ayudas'

beforeEach(preparar)
afterEach(() => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})
const cotizaciones = () => peticiones.filter((p) => p.ruta === '/envios/cotizar')
async function hastaEnvio() {
  await conSesion()
  const m = await montar()
  await llenar(m.w)
  return m
}

describe('checkout: cotización de envío', () => {
  it('cotiza con ciudad, estado, CP y las líneas sin precios', async () => {
    await hastaEnvio()
    expect(cotizaciones()[0].cuerpo).toEqual({ domicilio: { ciudad: 'Puebla', estado: 'Puebla', codigoPostal: domicilio.codigoPostal }, lineas: [{ ...a, cantidad: 1 }] })
  })
  it('muestra los métodos con costo, días y aviso del servidor, y mueve el foco al paso', async () => {
    const { w } = await hastaEnvio()
    const opciones = w.findAll('input[type="radio"]')
    expect(opciones).toHaveLength(2)
    expect(w.get('fieldset legend').text()).toContain('Método de envío')
    expect(w.text()).toContain('$258.00')
    expect(w.text()).toContain('6 a 8 días')
    expect(w.text()).toContain('cargos aduanales')
    expect(w.get('[role="status"]').text()).toContain('2 opciones de envío')
    expect(document.activeElement?.textContent?.trim()).toBe('Envío')
  })
  it('anuncia la carga de tarifas', async () => {
    await conSesion()
    const { w } = await montar()
    for (const [campo, valor] of Object.entries(domicilio)) await w.get(`input[name="${campo}"]`).setValue(valor)
    await w.get('form[data-domicilio]').trigger('submit')
    expect(w.get('[role="status"]').text()).toBe('Cargando tarifas de envío…')
    await asentar()
  })
  it.each([[502, 'no pudo atender'], [503, 'limitando'], [504, 'tardó demasiado']] as const)('%i: muestra el detail, conserva el carrito y reintenta', async (estado, detalle) => {
    fallos.de = (c) => (c === 'POST /envios/cotizar' ? estado : undefined)
    const { w } = await hastaEnvio()
    expect(w.get('[data-fallo-envio]').text()).toContain(detalle)
    expect(w.findAll('input[type="radio"]')).toHaveLength(0)
    expect(useCarrito().cuantas).toBe(1)
    fallos.de = undefined
    await w.get('[data-recotizar]').trigger('click')
    await asentar()
    expect(w.findAll('input[type="radio"]')).toHaveLength(2)
  })
  it('un 400 de domicilio vuelve al formulario con el detail y el error en su campo', async () => {
    const real = globalThis.fetch
    vi.stubGlobal('fetch', async (r: Request) =>
      r.url.endsWith('/envios/cotizar')
        ? Response.json({ detail: 'Revisa el domicilio.', errores: { 'domicilio.codigoPostal': ['Ese código no existe.'] } }, { status: 400 })
        : real(r))
    const { w } = await hastaEnvio()
    expect(w.get('form[data-domicilio]').text()).toContain('Ese código no existe.')
    expect(w.get('[data-fallo-envio]').text()).toContain('Revisa el domicilio.')
    expect(document.activeElement).toBe(w.get('[data-resumen-errores]').element)
  })
  it('lista vacía: lo dice', async () => {
    const real = globalThis.fetch
    vi.stubGlobal('fetch', async (r: Request) => (r.url.endsWith('/envios/cotizar') ? Response.json([]) : real(r)))
    const { w } = await hastaEnvio()
    expect(w.text()).toContain('No hay métodos de envío')
  })
  it('vuelve a cotizar al cambiar el carrito y al cambiar el domicilio', async () => {
    const { w } = await hastaEnvio()
    await useCarrito().cambiarCantidad(a, 3)
    await asentar()
    expect(cotizaciones()).toHaveLength(2)
    expect(cotizaciones()[1].cuerpo).toMatchObject({ lineas: [{ cantidad: 3 }] })
    await w.get('[data-cambiar-domicilio]').trigger('click')
    await llenar(w, { codigoPostal: '01000' })
    expect(cotizaciones()[2].cuerpo).toMatchObject({ domicilio: { codigoPostal: '01000' } })
  })
  it('una respuesta atrasada no pisa la cotización nueva', async () => {
    const real = globalThis.fetch
    let soltar = () => {}
    let n = 0
    vi.stubGlobal('fetch', async (r: Request) => {
      if (!r.url.endsWith('/envios/cotizar') || n++) return real(r)
      await new Promise<void>((ok) => (soltar = ok))
      return Response.json([])
    })
    const { w } = await hastaEnvio()
    await useCarrito().cambiarCantidad(a, 2)
    await asentar()
    soltar()
    await asentar()
    expect(w.findAll('input[type="radio"]')).toHaveLength(2)
  })
})
