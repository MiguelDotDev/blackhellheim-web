import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { playera } from '../../../../mock/catalogo'
import { responder } from '../../../../mock/respuestas'
import { useCarrito } from '@/entidades/carrito'
import PaginaDetalleProducto from './PaginaDetalleProducto.vue'

async function delMock(peticion: Request) {
  const r = responder(peticion.method, new URL(peticion.url).pathname)
  return Response.json(r.cuerpo, { status: r.estado })
}
const red = vi.fn(delMock)
const caida = async (): Promise<Response> => { throw new TypeError('sin red') }
beforeEach(() => {
  red.mockReset().mockImplementation(delMock)
  vi.stubGlobal('fetch', red)
  vi.stubGlobal('indexedDB', new IDBFactory())
  vi.stubGlobal('BroadcastChannel', undefined)
})
const montados: { unmount: () => void }[] = []
afterEach(() => {
  montados.splice(0).forEach((w) => w.unmount())
  vi.unstubAllGlobals()
})
const asentar = async () => {
  for (let i = 0; i < 5; i++) {
    await flushPromises()
    await new Promise((r) => setTimeout(r))
  }
}
async function montar(destino = `/catalogo/${playera.slug}`) {
  const vacio = { template: '<p>otra</p>' }
  const enrutador = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/catalogo', name: 'catalogo', component: vacio },
      { path: '/carrito', name: 'carrito', component: vacio },
      { path: '/acceso', name: 'acceso', component: vacio },
      { path: '/checkout', name: 'checkout', component: vacio },
      { path: '/catalogo/:slug', name: 'detalle-producto', component: PaginaDetalleProducto },
      { path: '/:rutaNoEncontrada(.*)*', name: 'no-encontrada', component: vacio },
    ],
  })
  await enrutador.push(destino)
  const pinia = createPinia()
  setActivePinia(pinia)
  const w = mount(RouterView, { global: { plugins: [pinia, enrutador] } })
  montados.push(w)
  await asentar()
  return { w, enrutador }
}
async function visitarYCortar() {
  await montar()
  montados.splice(0).forEach((w) => w.unmount())
  red.mockImplementation(caida)
}

describe('ficha sin conexión', () => {
  it('pide la ficha sin dar por buena la caché HTTP', async () => {
    await montar()
    expect(red.mock.calls[0]![0].cache).toBe('no-cache')
  })
  it('una ficha vista se muestra, fechada y con aviso de precio y disponibilidad', async () => {
    await visitarYCortar()
    const { w } = await montar()
    expect(w.get('h1').text()).toBe(playera.nombre)
    expect(w.get('[data-guardado]').attributes('role')).toBe('status')
    expect(w.get('[data-guardado]').text()).toMatch(/Guardado el \d/)
    expect(w.get('[data-guardado]').text()).toContain('pueden haber cambiado')
    await w.get('input[value="Ash"]').setValue()
    await w.get('input[value="2XL"]').setValue()
    expect(w.get('[data-precio]').text()).toContain('Precio guardado')
    expect(w.get('[data-precio]').text()).toMatch(/al guardar/)
  })
  it('Agregar y Comprar quedan deshabilitados, explicados, y no tocan el carrito', async () => {
    await visitarYCortar()
    const { w, enrutador } = await montar()
    await w.get('input[value="Ash"]').setValue()
    await w.get('input[value="2XL"]').setValue()
    for (const boton of ['[data-agregar]', '[data-comprar]']) {
      expect(w.get(boton).attributes('aria-disabled')).toBe('true')
    }
    expect(w.get('#motivo-compra').text()).toContain('necesitas conexión')
    await w.get('[data-agregar]').trigger('click')
    await w.get('[data-comprar]').trigger('click')
    await asentar()
    expect(useCarrito().lineas).toHaveLength(0)
    expect(enrutador.currentRoute.value.name).toBe('detalle-producto')
  })
  it('una ficha no vista da un mensaje claro con enlace al catálogo', async () => {
    red.mockImplementation(caida)
    const { w } = await montar('/catalogo/nunca-vista')
    expect(w.get('[role="alert"]').text()).toContain('no está guardada en este dispositivo')
    expect(w.get('[role="alert"] a').attributes('href')).toBe('/catalogo')
    expect(w.find('[role="alert"] button').exists()).toBe(true)
  })
  it('un 404 borra la copia', async () => {
    await montar()
    montados.splice(0).forEach((w) => w.unmount())
    red.mockImplementation(async () => Response.json({}, { status: 404 }))
    await montar()
    montados.splice(0).forEach((w) => w.unmount())
    red.mockImplementation(caida)
    const { w } = await montar()
    expect(w.find('h1').exists()).toBe(false)
    expect(w.get('[role="alert"]').text()).toContain('no está guardada')
  })
  it('un 403 no muestra la copia', async () => {
    await visitarYCortar()
    red.mockImplementation(async () => Response.json({}, { status: 403 }))
    const { w } = await montar()
    expect(w.find('h1').exists()).toBe(false)
    expect(w.get('[role="alert"]').text()).toContain('No pudimos cargar la playera.')
  })
  it('al volver la red consulta de nuevo y se puede comprar', async () => {
    await visitarYCortar()
    const { w } = await montar()
    red.mockImplementation(delMock)
    window.dispatchEvent(new Event('online'))
    await asentar()
    expect(w.find('[data-guardado]').exists()).toBe(false)
    await w.get('input[value="Ash"]').setValue()
    await w.get('input[value="2XL"]').setValue()
    expect(w.get('[data-agregar]').attributes('aria-disabled')).toBe('false')
  })
})

describe('corazón en la ficha', () => {
  it('habilitado con datos actuales y deshabilitado con la copia', async () => {
    const { w } = await montar()
    expect(w.get('[data-deseo]').attributes('disabled')).toBeUndefined()
    montados.splice(0).forEach((x) => x.unmount())
    red.mockImplementation(caida)
    expect((await montar()).w.get('[data-deseo]').attributes('disabled')).toBeDefined()
  })
})
