import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { playera } from '../../../../mock/catalogo'
import { useCarrito } from '@/entidades/carrito'
import { useSesion } from '@/entidades/sesion'
import { a, asentar, conSesion, fallos, llenar, montar, preparar } from './ayudas'

beforeEach(preparar)
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('checkout: entrada y domicilio', () => {
  it('con carrito muestra las líneas y el formulario', async () => {
    await conSesion(2)
    const { w } = await montar()
    expect(w.get('h1').text()).toBe('Checkout')
    expect(w.text()).toContain(playera.nombre)
    expect(w.find('form[data-domicilio]').exists()).toBe(true)
  })
  it('carrito vacío → catálogo con aviso', async () => {
    await conSesion(0)
    const { enrutador } = await montar()
    expect(enrutador.currentRoute.value.fullPath).toBe('/catalogo?aviso=carrito-vacio')
  })
  it('si el carrito no carga: error con reintento, sin salir', async () => {
    await conSesion()
    fallos.de = (c) => (c === 'GET /carrito' ? 503 : undefined)
    const { w, enrutador } = await montar()
    expect(enrutador.currentRoute.value.name).toBe('checkout')
    expect(w.get('[role="alert"]').text()).toContain('proveedor')
    fallos.de = undefined
    await w.get('[data-reintentar]').trigger('click')
    await asentar()
    expect(w.find('form[data-domicilio]').exists()).toBe(true)
  })
  it('variante sin existencia: avisa y manda al carrito', async () => {
    await conSesion()
    const v = playera.variantes.find((x) => x.varianteId === a.varianteId)!
    v.disponible = false
    const { w } = await montar()
    v.disponible = true
    expect(w.get('[role="alert"]').text()).toContain('sin existencia')
    expect(w.get('a[href="/carrito"]').text()).toContain('carrito')
    expect(w.find('form[data-domicilio]').exists()).toBe(false)
  })
  it('lo capturado se conserva al salir y volver, y se borra al cerrar sesión', async () => {
    await conSesion()
    const primero = await montar()
    await llenar(primero.w)
    primero.w.unmount()
    const segundo = await montar()
    await segundo.w.find('[data-cambiar-domicilio]').trigger('click')
    expect((segundo.w.get('input[name="calle"]').element as HTMLInputElement).value).toBe('Uno 1, Centro')
    segundo.w.unmount()
    await useSesion().cerrarSesion()
    await asentar()
    await useCarrito().desconectar()
    await conSesion()
    const tercero = await montar()
    expect((tercero.w.get('input[name="calle"]').element as HTMLInputElement).value).toBe('')
  })
})
