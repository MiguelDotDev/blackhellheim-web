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
beforeEach(() => {
  red.mockReset().mockImplementation(delMock)
  // Las reseñas van aparte: `red` simula solo la ficha.
  vi.stubGlobal('fetch', (r: Request) => (r.url.includes('/resenas') ? delMock(r) : red(r)))
  vi.stubGlobal('indexedDB', new IDBFactory())
  vi.stubGlobal('BroadcastChannel', undefined)
})
afterEach(() => vi.unstubAllGlobals())

async function montar(destino = `/catalogo/${playera.slug}`) {
  const vacio = { template: '<p>no encontrada</p>' }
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
  it('reintentar tras un fallo deja el foco en «Volver al catálogo»', async () => {
    red.mockImplementation(async () => Response.json({}, { status: 500 }))
    const { w } = await montar()
    await vi.waitFor(() => expect(w.find('[role="alert"] button').exists()).toBe(true))
    document.body.append(w.element.parentElement!)
    await w.get('[role="alert"] button').trigger('click')
    expect(document.activeElement?.textContent?.trim()).toBe('Volver al catálogo')
    document.body.innerHTML = ''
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
  const agregar = (w: Awaited<ReturnType<typeof montar>>['w']) => w.get('button[data-agregar]')
  const asentar = async () => {
    for (let i = 0; i < 5; i++) {
      await new Promise((r) => setTimeout(r, 5))
      await flushPromises()
    }
  }
  it('sin talla: Agregar se anuncia como no disponible, dice qué falta y no agrega', async () => {
    const { w } = await montar()
    await flushPromises()
    expect(agregar(w).attributes('aria-disabled')).toBe('true')
    expect(agregar(w).attributes('disabled')).toBeUndefined() // sigue alcanzable con teclado
    expect(agregar(w).attributes('aria-describedby')).toBe('motivo-compra')
    const motivo = w.get('#motivo-compra')
    await agregar(w).trigger('click')
    // Se vacía y se repone la única región viva: el lector lo vuelve a anunciar una vez.
    expect(motivo.attributes('aria-live')).toBe('polite')
    expect(motivo.text()).toBe('')
    await new Promise((r) => setTimeout(r, 150))
    expect(motivo.text()).toBe('Elige una talla.')
    expect(w.text().split('Elige una talla.')).toHaveLength(2)
    expect(w.find('[role="alert"]').exists()).toBe(false)
    expect(useCarrito().lineas).toEqual([])
  })
  it('agrega la variante exacta elegida y lo anuncia con enlace al carrito', async () => {
    const { w } = await montar()
    await flushPromises()
    await w.find('input[value="Ash"]').setValue()
    await w.find('input[value="L"]').setValue()
    expect(agregar(w).attributes('aria-disabled')).toBe('false')
    await agregar(w).trigger('click')
    await asentar()
    const elegida = playera.variantes.find((v) => v.color === 'Ash' && v.talla === 'L')!
    expect(useCarrito().lineas).toMatchObject([{ disenoSlug: playera.slug, varianteId: elegida.varianteId, cantidad: 1 }])
    expect(w.get('[data-resultado]').attributes('role')).toBe('status')
    expect(w.get('[data-resultado]').text()).toContain('Agregaste')
    expect(w.get('[data-resultado] a').attributes('href')).toBe('/carrito')
    await w.find('input[value="M"]').setValue()
    expect(w.get('[data-resultado]').text()).toBe('')
  })
  it('F5: la línea guarda nombre, color y talla para mostrar, sin precios', async () => {
    const { w } = await montar()
    await flushPromises()
    await w.find('input[value="M"]').setValue()
    await agregar(w).trigger('click')
    await asentar()
    const v = playera.variantes.find((x) => x.color === 'Aqua' && x.talla === 'M')!
    expect(useCarrito().lineas).toEqual([{ disenoSlug: playera.slug, varianteId: v.varianteId, cantidad: 1, nombre: playera.nombre, color: 'Aqua', talla: 'M' }])
  })
  it('variante sin existencia: no se agrega', async () => {
    red.mockImplementation(async () => Response.json({ ...playera, variantes: playera.variantes.map((v) => ({ ...v, disponible: v.talla !== 'M' })) }))
    const { w } = await montar()
    await flushPromises()
    await w.find('input[value="M"]').trigger('change')
    await agregar(w).trigger('click')
    await asentar()
    expect(useCarrito().lineas).toEqual([])
    expect(agregar(w).attributes('aria-disabled')).toBe('true')
  })
  it('si el carrito rechaza, se anuncia como alerta', async () => {
    const { w } = await montar()
    await flushPromises()
    await w.find('input[value="M"]').setValue()
    await useCarrito().agregar({ disenoSlug: playera.slug, varianteId: playera.variantes.find((v) => v.color === 'Aqua' && v.talla === 'M')!.varianteId }, 10)
    await agregar(w).trigger('click')
    await asentar()
    expect(w.get('[role="alert"]').text()).toContain('Ya tienes 10 en el carrito: Playera de Prueba Colorida, talla M.')
  })
  it('Comprar ahora agrega la variante elegida y lleva al checkout', async () => {
    const { w, enrutador } = await montar()
    await flushPromises()
    await w.find('input[value="M"]').setValue()
    await w.get('[data-comprar]').trigger('click')
    await asentar()
    expect(useCarrito().lineas).toMatchObject([{ disenoSlug: playera.slug, cantidad: 1, talla: 'M' }])
    expect(enrutador.currentRoute.value.name).toBe('checkout')
  })
  it('Comprar ahora sin talla dice qué falta y no navega', async () => {
    const { w, enrutador } = await montar()
    await flushPromises()
    const comprar = w.get('[data-comprar]')
    expect(comprar.attributes('aria-disabled')).toBe('true')
    expect(w.get(`#${comprar.attributes('aria-describedby')}`).text()).not.toBe('')
    await comprar.trigger('click')
    await asentar()
    expect(useCarrito().lineas).toEqual([])
    expect(enrutador.currentRoute.value.name).toBe('detalle-producto')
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
    await vi.waitFor(() => expect(w.find('[role="alert"]').text()).toContain('No pudimos cargar la playera.'))
    await w.find('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(w.find('h1').exists()).toBe(true)
  })
})
