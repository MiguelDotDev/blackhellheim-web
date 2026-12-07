import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { responder } from '../../../../mock/respuestas'
import PaginaCatalogo from './PaginaCatalogo.vue'

/** `fetch` contra el mock, sin red. */
async function delMock(peticion: Request) {
  const url = new URL(peticion.url)
  const r = responder(peticion.method, url.pathname, { consulta: Object.fromEntries(url.searchParams) })
  return Response.json(r.cuerpo, { status: r.estado })
}
const red = vi.fn(delMock)
beforeEach(() => {
  setActivePinia(createPinia())
  red.mockReset().mockImplementation(delMock)
  vi.stubGlobal('fetch', red)
})
afterEach(() => vi.unstubAllGlobals())

async function montar(destino = '/catalogo') {
  const vacio = { template: '<p />' }
  const enrutador = createRouter({ history: createMemoryHistory(), routes: [{ path: '/catalogo', name: 'catalogo', component: vacio }, { path: '/catalogo/:slug', component: vacio }] })
  await enrutador.push(destino)
  const w = mount(PaginaCatalogo, { global: { plugins: [enrutador] } })
  return { w, enrutador }
}
const ultimaUrl = () => new URL(red.mock.calls.at(-1)![0].url)

describe('página de catálogo', () => {
  it('avisa cuando se llega desde un checkout con el carrito vacío', async () => {
    const { w } = await montar('/catalogo?aviso=carrito-vacio')
    expect(w.get('[data-aviso]').attributes('role')).toBe('status')
    expect(w.get('[data-aviso]').text()).toContain('Tu carrito está vacío')
  })
  it('muestra esqueletos y luego imagen, nombre, precio y enlace por slug', async () => {
    const { w } = await montar()
    expect(w.find('[data-esqueleto]').exists()).toBe(true)
    await flushPromises()
    expect(w.find('[data-esqueleto]').exists()).toBe(false)
    expect(w.find('a[href="/catalogo/playera-de-prueba-colorida"]').text()).toContain('Desde $439.00')
    expect(w.find('img').attributes('alt')).toBe('Playera de Prueba Colorida')
    expect(w.find('img').attributes('loading')).toBe('lazy')
  })
  it('reintentar tras un fallo deja el foco en el título', async () => {
    red.mockImplementation(async () => Response.json({}, { status: 500 }))
    const { w } = await montar()
    await flushPromises()
    document.body.append(w.element)
    await w.findAll('button').find((b) => b.text() === 'Reintentar')!.trigger('click')
    expect(document.activeElement?.tagName).toBe('H1')
    w.element.remove()
  })
  it('una imagen rota deja un marcador con texto alternativo', async () => {
    const { w } = await montar()
    await flushPromises()
    await w.find('img').trigger('error')
    expect(w.find('[role="img"]').attributes('aria-label')).toBe('Playera de Prueba Colorida')
  })
  it('los filtros de la dirección llegan al API y llenan el formulario', async () => {
    const { w } = await montar('/catalogo?color=aqua&precioMax=500&orden=nombre&pagina=1')
    await flushPromises()
    expect(Object.fromEntries(ultimaUrl().searchParams)).toEqual({ color: 'aqua', precioMax: '500', orden: 'nombre', pagina: '1' })
    expect((w.find('input[name="color"]').element as HTMLInputElement).value).toBe('aqua')
  })
  it('aplicar filtros actualiza la dirección, vuelve a la página 1 y recarga', async () => {
    // La búsqueda ya no es un campo de los filtros: viaja en la dirección y «Aplicar» la conserva.
    const { w, enrutador } = await montar('/catalogo?pagina=2&texto=zzz')
    await flushPromises()
    await w.find('input[name="precioMin"]').setValue('10')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(enrutador.currentRoute.value.query).toEqual({ texto: 'zzz', precioMin: '10' })
    expect(ultimaUrl().searchParams.get('texto')).toBe('zzz')
    expect(w.text()).toContain('No hay playeras que coincidan.')
  })
  it('pagina con enlaces que conservan los filtros', async () => {
    red.mockImplementation(async () => Response.json({ elementos: [], pagina: 2, tamano: 12, total: 30 }))
    const { w } = await montar('/catalogo?color=aqua&pagina=2')
    await flushPromises()
    expect(w.text()).toContain('Página 2 de 3')
    expect(w.find('a[rel="next"]').attributes('href')).toBe('/catalogo?color=aqua&pagina=3')
    expect(w.find('a[rel="prev"]').attributes('href')).toBe('/catalogo?color=aqua&pagina=1')
  })
  it('error de red: alerta con reintento', async () => {
    red.mockRejectedValueOnce(new TypeError('sin red'))
    const { w } = await montar()
    await flushPromises()
    expect(w.find('[role="alert"]').text()).toContain('No pudimos cargar el catálogo.')
    await w.find('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(w.find('[role="alert"]').exists()).toBe(false)
    expect(w.text()).toContain('Playera de Prueba Colorida')
  })
  it('un fallo de red no borra lo ya mostrado', async () => {
    const { w, enrutador } = await montar()
    await flushPromises()
    red.mockRejectedValueOnce(new TypeError('sin red'))
    await enrutador.push('/catalogo?texto=otra')
    await flushPromises()
    expect(w.find('[role="alert"]').exists()).toBe(true)
    expect(w.text()).toContain('Playera de Prueba Colorida')
  })
  it('filtro inválido: muestra el mensaje del backend', async () => {
    const { w } = await montar('/catalogo?precioMin=-1')
    await flushPromises()
    expect(w.find('[role="alert"]').text()).toContain('El precio mínimo no puede ser negativo.')
  })
  it('una respuesta atrasada no pisa a la nueva', async () => {
    let soltar!: () => void
    red.mockImplementationOnce(async (p) => {
      await new Promise<void>((r) => { soltar = r })
      return delMock(p)
    })
    const { w, enrutador } = await montar()
    await enrutador.push('/catalogo?texto=zzz')
    await flushPromises()
    soltar()
    await flushPromises()
    expect(w.text()).toContain('No hay playeras que coincidan.')
  })
})
