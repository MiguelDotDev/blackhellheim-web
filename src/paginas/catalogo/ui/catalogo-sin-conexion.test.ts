import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { responder } from '../../../../mock/respuestas'
import PaginaCatalogo from './PaginaCatalogo.vue'

async function delMock(peticion: Request) {
  const url = new URL(peticion.url)
  const r = responder(peticion.method, url.pathname, { consulta: Object.fromEntries(url.searchParams) })
  return Response.json(r.cuerpo, { status: r.estado })
}
const red = vi.fn(delMock)
const caida = async (): Promise<Response> => { throw new TypeError('sin red') }
beforeEach(() => {
  red.mockReset().mockImplementation(delMock)
  vi.stubGlobal('fetch', red)
  vi.stubGlobal('indexedDB', new IDBFactory())
})
const montados: { unmount: () => void }[] = []
afterEach(() => {
  montados.splice(0).forEach((w) => w.unmount())
  vi.unstubAllGlobals()
})

/** fake-indexeddb responde en macrotareas. */
const asentar = async () => {
  for (let i = 0; i < 5; i++) {
    await flushPromises()
    await new Promise((r) => setTimeout(r))
  }
}
async function montar(destino = '/catalogo') {
  setActivePinia(createPinia())
  const vacio = { template: '<p />' }
  const enrutador = createRouter({ history: createMemoryHistory(), routes: [{ path: '/catalogo', name: 'catalogo', component: vacio }, { path: '/catalogo/:slug', component: vacio }] })
  await enrutador.push(destino)
  const w = mount(PaginaCatalogo, { global: { plugins: [enrutador] } })
  montados.push(w)
  await asentar()
  return { w, enrutador }
}
async function visitarYCortar() {
  const { w } = await montar()
  w.unmount()
  montados.pop()
  red.mockImplementation(caida)
}

describe('catálogo sin conexión', () => {
  it('pide el catálogo sin dar por buena la caché HTTP', async () => {
    await montar()
    expect(red.mock.calls[0]![0].cache).toBe('no-cache')
  })
  it.each([
    ['sin respuesta', caida],
    ['5xx', async () => Response.json({}, { status: 503 })],
  ])('%s: muestra lo guardado, fechado y con aviso de precios, sin filtros ni paginación', async (_, fallo) => {
    await visitarYCortar()
    red.mockImplementation(fallo)
    const { w } = await montar('/catalogo?color=aqua&pagina=2')
    const aviso = w.get('[data-guardado]')
    expect(aviso.attributes('role')).toBe('status')
    expect(aviso.text()).toContain('datos guardados')
    expect(aviso.text()).toContain('pueden haber cambiado')
    expect(w.get('li').text()).toContain('Playera de Prueba Colorida')
    expect(w.get('li').text()).toMatch(/Guardado el \d{1,2} de \p{L}+ de \d{4}/u)
    expect(w.find('form').exists()).toBe(false)
    expect(w.find('nav[aria-label="Paginación"]').exists()).toBe(false)
  })
  it('sin nada guardado lo dice y permite reintentar', async () => {
    red.mockImplementation(caida)
    const { w } = await montar()
    expect(w.get('[role="alert"]').text()).toContain('No pudimos cargar el catálogo.')
    expect(w.get('[role="alert"]').text()).toContain('no hay playeras guardadas en este dispositivo')
    expect(w.find('[role="alert"] button').exists()).toBe(true)
  })
  it('al volver la red consulta de nuevo y quita lo guardado', async () => {
    await visitarYCortar()
    const { w } = await montar()
    red.mockImplementation(delMock)
    window.dispatchEvent(new Event('online'))
    await asentar()
    expect(w.find('[data-guardado]').exists()).toBe(false)
    expect(w.find('form').exists()).toBe(true)
    expect(w.text()).not.toContain('Guardado el')
  })
  it('un error del cliente (400) no muestra datos guardados', async () => {
    await visitarYCortar()
    red.mockImplementation(delMock)
    const { w } = await montar('/catalogo?precioMin=-1')
    expect(w.find('[data-guardado]').exists()).toBe(false)
    expect(w.get('[role="alert"]').text()).toContain('El precio mínimo no puede ser negativo.')
  })
})

describe('corazones en el catálogo', () => {
  it('cada tarjeta tiene el suyo fuera del enlace', async () => {
    const { w } = await montar()
    expect(w.get('li [data-deseo]').attributes('aria-pressed')).toBe('false')
    expect(w.find('li a [data-deseo]').exists()).toBe(false)
    expect(w.get('li [data-deseo]').attributes('disabled')).toBeUndefined()
  })
  it('en la vista guardada está deshabilitado', async () => {
    await visitarYCortar()
    const { w } = await montar()
    expect(w.get('li [data-deseo]').attributes('disabled')).toBeDefined()
  })
})
