import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { responder } from '../../../../mock/respuestas'
import { useCarrito } from '@/entidades/carrito'
import { useCheckout } from '../modelo/useCheckout'
import { a, asentar, conSesion, domicilio, fallos, llenar, montar, peticiones, preparar } from './ayudas'

beforeEach(preparar)
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  document.body.innerHTML = ''
})
const creaciones = () => peticiones.filter((p) => p.clave === 'POST /pedidos')
const validaciones = () => peticiones.filter((p) => p.clave === 'POST /codigos-creadora/validar')
const claves = () => creaciones().map((p) => p.idempotencia)
type W = Awaited<ReturnType<typeof montar>>['w']
async function hastaEnvio() {
  await conSesion()
  const m = await montar()
  await llenar(m.w)
  await m.w.get('input[value="STANDARD"]').setValue()
  return m
}
const campo = (w: W) => w.get('input[name="codigoCreadora"]')
async function aplicar(w: W, codigo: string) {
  await campo(w).setValue(codigo)
  await w.get('[data-validar-codigo]').trigger('click')
  await asentar()
}
async function quitar(w: W) {
  await w.get('[data-quitar-codigo]').trigger('click')
  await asentar()
}
async function pedir(w: W) {
  await w.get('[data-crear-pedido]').trigger('click')
  await asentar()
}
async function otraVez(w: W) {
  await w.get('[data-cambiar-envio]').trigger('click')
  await asentar()
}
const errorCampo = (w: W) => w.get('[data-error-codigo]')
/** Cambia la respuesta de una ruta; el resto llega al mock. */
function interceptar(ruta: string, respuesta: () => Response) {
  const real = globalThis.fetch
  vi.stubGlobal('fetch', async (r: Request) => (r.url.endsWith(ruta) ? respuesta() : real(r)))
}
const noDisponible = () => Response.json({ detail: 'Revisa los campos indicados.', errores: { codigoCreadora: ['Ese código no está disponible.'] } }, { status: 400 })

describe('idempotencia con código de creadora', () => {
  it('sin código: la firma y el cuerpo son los de siempre', async () => {
    const { w } = await hastaEnvio()
    await pedir(w)
    const esperado = { domicilio, lineas: [{ ...a, cantidad: 1 }], metodoEnvioId: 'STANDARD' }
    expect(useCheckout().intento?.firma).toBe(JSON.stringify(esperado))
    expect(creaciones()[0].cuerpo).toStrictEqual(esperado)
    await otraVez(w)
    await campo(w).setValue('   ')
    await pedir(w)
    expect(claves()[1]).toBe(claves()[0])
  })
  it('respuesta perdida: reintentar con el mismo código reutiliza la clave', async () => {
    const { w } = await hastaEnvio()
    await aplicar(w, 'ana10')
    fallos.de = (c) => (c === 'POST /pedidos' ? 'red' : undefined)
    await pedir(w)
    fallos.de = undefined
    await pedir(w)
    expect(claves()[1]).toBe(claves()[0])
    expect(creaciones()[1].cuerpo).toMatchObject({ codigoCreadora: 'ANA10' })
    expect(w.find('[data-resumen-pedido]').exists()).toBe(true)
  })
  it('escrito con otras mayúsculas y espacios es el mismo código: misma clave', async () => {
    const { w } = await hastaEnvio()
    await aplicar(w, 'ANA10')
    await pedir(w)
    await otraVez(w)
    await aplicar(w, '  ana10 ')
    await pedir(w)
    expect(claves()[1]).toBe(claves()[0])
  })
  it('añadir, cambiar o quitar el código genera clave nueva y nunca 409', async () => {
    const real = globalThis.fetch
    const estados: number[] = []
    vi.stubGlobal('fetch', async (r: Request) => {
      const url = r.url
      const res = await real(r)
      if (url.endsWith('/pedidos')) estados.push(res.status)
      return res
    })
    // Segundo código activo, dado de alta en el mock.
    const alta = responder('POST', '/auth/registro', { cuerpo: { correo: 'admin@ejemplo.com', contrasena: 'secreta123' } })
    responder('POST', '/admin/codigos-creadora', { cuerpo: { codigo: 'LUZ20', nombreCreadora: 'Luz' }, cabeceras: { authorization: `Bearer ${(alta.cuerpo as { tokenAcceso: string }).tokenAcceso}` } })
    const { w } = await hastaEnvio()
    await pedir(w)
    for (const cambio of [() => aplicar(w, 'ANA10'), () => aplicar(w, 'LUZ20'), () => quitar(w)]) {
      await otraVez(w)
      await cambio()
      await pedir(w)
    }
    expect(estados).toEqual([201, 201, 201, 201])
    expect(new Set(claves()).size).toBe(4)
    expect(creaciones().map((p) => (p.cuerpo as { codigoCreadora?: string }).codigoCreadora)).toEqual([undefined, 'ANA10', 'LUZ20', undefined])
  })
})

describe('campo del código en el checkout', () => {
  it('aplica el código normalizado, lo anuncia, no cambia importes y viaja con el pedido', async () => {
    const { w } = await hastaEnvio()
    expect((campo(w).element as HTMLInputElement).labels?.[0].textContent).toContain('Código de creadora')
    const antes = w.get('fieldset').text()
    await aplicar(w, ' ana10 ')
    expect(validaciones()[0].cuerpo).toEqual({ codigo: 'ANA10' })
    expect(w.get('[data-estado-codigo]').attributes('role')).toBe('status')
    expect(w.get('[data-estado-codigo]').text()).toBe('Código ANA10 aplicado. No cambia el precio ni el total.')
    expect(w.get('fieldset').text()).toBe(antes)
    await pedir(w)
    expect(creaciones()[0].cuerpo).toEqual({ domicilio, lineas: [{ ...a, cantidad: 1 }], metodoEnvioId: 'STANDARD', codigoCreadora: 'ANA10' })
    expect(w.get('[data-resumen-pedido]').text()).toContain('Código de creadora: ANA10')
  })
  it('400 al validar: motivo en el campo con alerta y foco; quitado, se compra sin código', async () => {
    const { w } = await hastaEnvio()
    await aplicar(w, 'VIEJO1')
    expect(errorCampo(w).attributes('role')).toBe('alert')
    expect(errorCampo(w).text()).toContain('Ese código no está disponible.')
    expect(campo(w).attributes('aria-invalid')).toBe('true')
    expect(campo(w).attributes('aria-describedby')).toContain(errorCampo(w).attributes('id'))
    expect(document.activeElement).toBe(campo(w).element)
    await quitar(w)
    expect(w.find('[data-error-codigo]').exists()).toBe(false)
    await pedir(w)
    expect(creaciones()[0].cuerpo).not.toHaveProperty('codigoCreadora')
  })
  it('formato inválido o campo vacío: no llama al servidor', async () => {
    const { w } = await hastaEnvio()
    await aplicar(w, 'a-1')
    expect(errorCampo(w).text()).toContain('4 a 20 letras o números')
    await aplicar(w, '')
    expect(errorCampo(w).text()).toContain('Escribe un código')
    expect(validaciones()).toHaveLength(0)
  })
  it('un código escrito sin aplicar no se pierde en silencio: no crea el pedido y enfoca el campo', async () => {
    const { w } = await hastaEnvio()
    await campo(w).setValue('ANA10')
    await pedir(w)
    expect(creaciones()).toHaveLength(0)
    expect(errorCampo(w).text()).toContain('Aplica el código o quítalo')
    expect(document.activeElement).toBe(campo(w).element)
  })
  it('editar un código aplicado deja de enviarlo', async () => {
    const { w } = await hastaEnvio()
    await aplicar(w, 'ANA10')
    await campo(w).setValue('ANA1')
    expect(useCheckout().codigo).toBe('')
    expect(w.get('[data-estado-codigo]').text()).toBe('')
  })
  it('doble clic valida una vez; la respuesta de un texto ya cambiado se ignora', async () => {
    const { w } = await hastaEnvio()
    await campo(w).setValue('ANA10')
    void w.get('[data-validar-codigo]').trigger('click')
    void w.get('[data-validar-codigo]').trigger('click')
    await campo(w).setValue('OTRO1')
    await asentar()
    expect(validaciones()).toHaveLength(1)
    expect(useCheckout().codigo).toBe('')
  })
  it('429: avisa la espera, bloquea el botón y lo libera al terminar sin reintentar solo', async () => {
    const { w } = await hastaEnvio()
    let llamadas = 0
    interceptar('/validar', () => (llamadas++, Response.json({ codigo: 'demasiadas_solicitudes', retryAfter: 60 }, { status: 429 })))
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    await aplicar(w, 'ANA10')
    expect(errorCampo(w).text()).toContain('Espera 60 segundos')
    const boton = w.get('[data-validar-codigo]')
    expect(boton.attributes('aria-disabled')).toBe('true')
    await boton.trigger('click')
    await vi.advanceTimersByTimeAsync(59_000)
    expect(boton.attributes('aria-disabled')).toBe('true')
    await vi.advanceTimersByTimeAsync(1_000)
    expect(boton.attributes('aria-disabled')).toBe('false')
    expect(llamadas).toBe(1)
  })
  it.each([['red', 'No hay conexión'], [503, 'El servidor no pudo validar']] as const)('fallo %s al validar: aviso y reintento posible', async (tipo, texto) => {
    const { w } = await hastaEnvio()
    fallos.de = (c) => (c.endsWith('/validar') ? tipo : undefined)
    await aplicar(w, 'ANA10')
    expect(errorCampo(w).text()).toContain(texto)
    fallos.de = undefined
    await w.get('[data-validar-codigo]').trigger('click')
    await asentar()
    expect(useCheckout().codigo).toBe('ANA10')
    expect(w.find('[data-error-codigo]').exists()).toBe(false)
  })
  it('400 del pedido por el código: mensaje en el campo, se quita y se reintenta sin perder el formulario', async () => {
    const { w } = await hastaEnvio()
    await aplicar(w, 'ANA10')
    const real = globalThis.fetch
    interceptar('/pedidos', noDisponible)
    await pedir(w)
    expect(errorCampo(w).text()).toContain('Ese código no está disponible.')
    expect(document.activeElement).toBe(campo(w).element)
    expect((campo(w).element as HTMLInputElement).value).toBe('ANA10')
    expect((w.get('input[value="STANDARD"]').element as HTMLInputElement).checked).toBe(true)
    expect(useCheckout().borrador).toEqual(domicilio)
    vi.stubGlobal('fetch', real)
    await quitar(w)
    expect(document.activeElement).toBe(campo(w).element)
    await pedir(w)
    expect(creaciones().at(-1)!.cuerpo).not.toHaveProperty('codigoCreadora')
    expect(w.find('[data-resumen-pedido]').exists()).toBe(true)
  })
  it('tras una respuesta perdida que vació el carrito, un 400 por el código conserva las líneas', async () => {
    const { w } = await hastaEnvio()
    fallos.de = (c) => (c === 'POST /pedidos' ? 'red' : undefined)
    await pedir(w)
    fallos.de = undefined
    expect(useCarrito().cuantas).toBe(0)
    await aplicar(w, 'ANA10')
    const real = globalThis.fetch
    interceptar('/pedidos', noDisponible)
    await pedir(w)
    vi.stubGlobal('fetch', real)
    await quitar(w)
    await pedir(w)
    expect(w.find('[data-resumen-pedido]').exists()).toBe(true)
  })
})
