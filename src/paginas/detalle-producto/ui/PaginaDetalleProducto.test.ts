import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { playera } from '../../../../mock/catalogo'
import { responder } from '../../../../mock/respuestas'
import PaginaDetalleProducto from './PaginaDetalleProducto.vue'

async function delMock(peticion: Request) {
  const r = responder(peticion.method, new URL(peticion.url).pathname)
  return Response.json(r.cuerpo, { status: r.estado })
}
const red = vi.fn(delMock)
beforeEach(() => {
  red.mockReset().mockImplementation(delMock)
  vi.stubGlobal('fetch', red)
})
afterEach(() => vi.unstubAllGlobals())

async function montar(destino = `/catalogo/${playera.slug}`) {
  const vacio = { template: '<p>no encontrada</p>' }
  const enrutador = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/catalogo', name: 'catalogo', component: vacio },
      { path: '/catalogo/:slug', name: 'detalle-producto', component: PaginaDetalleProducto },
      { path: '/:rutaNoEncontrada(.*)*', name: 'no-encontrada', component: vacio },
    ],
  })
  await enrutador.push(destino)
  const w = mount(RouterView, { global: { plugins: [enrutador] } })
  return { w, enrutador }
}
const principal = (w: Awaited<ReturnType<typeof montar>>['w']) => w.find('[data-principal]')

describe('detalle de producto', () => {
  it('carga por slug con esqueleto y muestra la imagen del primer color', async () => {
    const { w } = await montar()
    expect(w.find('[data-esqueleto]').exists()).toBe(true)
    await flushPromises()
    expect(w.find('h1').text()).toBe('Playera de Prueba Colorida')
    expect(principal(w).attributes('src')).toContain('aqua-front.png')
    expect(principal(w).attributes('alt')).toBe('Playera de Prueba Colorida, color Aqua')
  })
  it('cambiar color y talla cambia imagen y precio', async () => {
    const { w } = await montar()
    await flushPromises()
    await w.find('input[value="Ash"]').setValue()
    await w.find('input[value="2XL"]').setValue()
    expect(principal(w).attributes('src')).toContain('ash-front.png')
    expect(w.find('[data-precio]').text()).toContain('$479.00')
  })
  it('al cambiar de color no reutiliza la imagen anterior mientras carga la nueva', async () => {
    const { w } = await montar()
    await flushPromises()
    const anterior = principal(w).element
    await w.find('input[value="Ash"]').setValue()
    expect(principal(w).element).not.toBe(anterior)
    await w.find('input[value="M"]').setValue()
    const actual = principal(w).element
    await w.find('input[value="L"]').setValue()
    expect(principal(w).element).toBe(actual)
  })
  it('sin mockups usa las imágenes generales en una galería de botones', async () => {
    red.mockImplementation(async () => Response.json({ ...playera, imagenesPorColor: [], imagenes: ['https://x/1.png', 'https://x/2.png'] }))
    const { w } = await montar()
    await flushPromises()
    expect(principal(w).attributes('src')).toBe('https://x/1.png')
    const miniaturas = w.findAll('ul[aria-label="Galería"] button')
    await miniaturas[1].trigger('click')
    expect(miniaturas[1].attributes('aria-pressed')).toBe('true')
    expect(principal(w).attributes('src')).toBe('https://x/2.png')
    await principal(w).trigger('error')
    expect(principal(w).attributes('role')).toBe('img')
    expect(principal(w).attributes('aria-label')).toContain('imagen 2 de 2')
  })
  it('los botones de compra están deshabilitados y dicen qué falta', async () => {
    const { w } = await montar()
    await flushPromises()
    const botones = w.findAll('button').filter((b) => /carrito|Comprar/.test(b.text()))
    expect(botones).toHaveLength(2)
    expect(botones.every((b) => b.attributes('disabled') !== undefined)).toBe(true)
    expect(w.find('#motivo-compra').text()).toBe('Elige una talla. La compra estará disponible próximamente.')
    await w.find('input[value="M"]').setValue()
    expect(w.find('#motivo-compra').text()).toBe('La compra estará disponible próximamente.')
  })
  it('slug inexistente → no encontrada, sin cambiar la dirección', async () => {
    const { w, enrutador } = await montar('/catalogo/no-existe')
    await flushPromises()
    expect(enrutador.currentRoute.value.name).toBe('no-encontrada')
    expect(enrutador.currentRoute.value.path).toBe('/catalogo/no-existe')
    expect(w.text()).toContain('no encontrada')
  })
  it('error de red: alerta con reintento', async () => {
    red.mockRejectedValueOnce(new TypeError('sin red'))
    const { w } = await montar()
    await flushPromises()
    expect(w.find('[role="alert"]').text()).toContain('No pudimos cargar la playera.')
    await w.find('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(w.find('h1').exists()).toBe(true)
  })
})
