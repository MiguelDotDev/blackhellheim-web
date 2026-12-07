import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { DOMWrapper, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { playera } from '../../../../mock/catalogo'
import { responder } from '../../../../mock/respuestas'
import { useCarrito } from '@/entidades/carrito'
import PaginaCatalogo from './PaginaCatalogo.vue'

/** Ficha con una sola variante disponible (el resto agotadas). */
const unaSola = { ...playera, variantes: playera.variantes.map((v, i) => ({ ...v, disponible: i === 3 })) }
let detalle: unknown = playera

async function delMock(p: Request) {
  const url = new URL(p.url)
  if (url.pathname === `/catalogo/playeras/${playera.slug}`) return Response.json(detalle)
  const r = responder(p.method, url.pathname, { consulta: Object.fromEntries(url.searchParams) })
  return Response.json(r.cuerpo, { status: r.estado })
}
beforeEach(() => {
  detalle = playera
  setActivePinia(createPinia())
  vi.stubGlobal('fetch', vi.fn(delMock))
  vi.stubGlobal('indexedDB', new IDBFactory())
  vi.stubGlobal('BroadcastChannel', undefined)
})
afterEach(() => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

/** El carrito local escribe en IndexedDB (fake): hace falta ceder turnos al reloj. */
const asentar = async () => {
  for (let i = 0; i < 6; i++) {
    await flushPromises()
    await new Promise((r) => setTimeout(r))
  }
}

async function montar(destino = '/catalogo') {
  const vacio = { template: '<p />' }
  const enrutador = createRouter({ history: createMemoryHistory(), routes: [{ path: '/catalogo', name: 'catalogo', component: vacio }, { path: '/catalogo/:slug', component: vacio }] })
  await enrutador.push(destino)
  const w = mount(PaginaCatalogo, { global: { plugins: [enrutador] }, attachTo: document.body })
  await flushPromises()
  return { w, enrutador }
}
const botonFiltros = (w: Awaited<ReturnType<typeof montar>>['w']) => w.get('button[aria-controls="panel-filtros"]')
const agregar = (w: Awaited<ReturnType<typeof montar>>['w']) => w.get('[data-agregar-rapido]')

describe('filtros retraíbles', () => {
  it('arrancan cerrados, con botón «Filtros» que declara aria-expanded y aria-controls', async () => {
    const { w } = await montar()
    expect(botonFiltros(w).text()).toContain('Filtros')
    expect(botonFiltros(w).attributes('aria-expanded')).toBe('false')
    expect(w.get('#panel-filtros').isVisible()).toBe(false)
    expect(w.find('[data-chips]').exists()).toBe(false)
    await botonFiltros(w).trigger('click')
    expect(botonFiltros(w).attributes('aria-expanded')).toBe('true')
    expect(w.get('#panel-filtros').isVisible()).toBe(true)
  })
  it('con filtros activos, cerrados: muestra cuántos, chips quitables y «Quitar filtros»', async () => {
    const { w } = await montar('/catalogo?color=aqua&precioMax=500&orden=nombre')
    expect(botonFiltros(w).attributes('aria-expanded')).toBe('false')
    expect(botonFiltros(w).text()).toContain('2')
    const chips = w.findAll('[data-chips] a[aria-label]').map((a) => a.attributes('aria-label'))
    expect(chips).toEqual(['Quitar filtro Color: aqua', 'Quitar filtro Precio máximo: 500'])
    expect(w.find('[data-chips]').text()).toContain('Quitar filtros')
    // El chip quita solo su filtro y conserva el resto.
    expect(w.findAll('[data-chips] a[aria-label]')[0]!.attributes('href')).toBe('/catalogo?precioMax=500&orden=nombre')
  })
  it('al abrir con filtros aplicados no los pierde y «Aplicar» los conserva con la búsqueda', async () => {
    const { w, enrutador } = await montar('/catalogo?texto=playera&color=aqua')
    await botonFiltros(w).trigger('click')
    expect((w.get('input[name="color"]').element as HTMLInputElement).value).toBe('aqua')
    await w.get('input[name="talla"]').setValue('M')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(enrutador.currentRoute.value.query).toEqual({ texto: 'playera', color: 'aqua', talla: 'M' })
  })
  it('el campo «Buscar» ya no está dentro de los filtros', async () => {
    const { w } = await montar()
    expect(w.find('input[name="texto"]').exists()).toBe(false)
  })
})

describe('búsqueda en el catálogo', () => {
  it('muestra el término como chip quitable', async () => {
    const { w } = await montar('/catalogo?texto=zzz&color=aqua')
    const chip = w.get('[data-chips] a[aria-label="Quitar búsqueda: zzz"]')
    expect(chip.text()).toContain('Búsqueda: zzz')
    expect(chip.attributes('href')).toBe('/catalogo?color=aqua')
  })
  it('sin resultados: mensaje claro y acción para limpiar', async () => {
    const { w } = await montar('/catalogo?texto=zzz')
    expect(w.text()).toContain('No hay playeras que coincidan.')
    const limpiar = w.get('[data-sin-resultados] a')
    expect(limpiar.text()).toContain('Limpiar búsqueda y filtros')
    expect(limpiar.attributes('href')).toBe('/catalogo')
  })
})

describe('agregar al carrito desde la tarjeta', () => {
  it('el botón tiene nombre accesible con el diseño y mide al menos 44 px (min-h-11)', async () => {
    const { w } = await montar()
    expect(agregar(w).attributes('aria-label')).toBe(`Agregar al carrito: ${playera.nombre}`)
    expect(agregar(w).classes()).toContain('min-h-11')
  })
  it('con una sola variante disponible agrega directo y lo anuncia', async () => {
    detalle = unaSola
    const { w } = await montar()
    await agregar(w).trigger('click')
    await asentar()
    expect(useCarrito().cuantas).toBe(1)
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    const v = unaSola.variantes[3]!
    expect(w.get('[data-estado-carrito]').text()).toContain(`Agregaste ${playera.nombre}, ${v.color}, talla ${v.talla} al carrito.`)
    expect(w.get('[data-estado-carrito]').attributes('aria-live')).toBe('polite')
  })
  it('con varias abre el selector; Agregar exige color y talla; Escape cierra y devuelve el foco', async () => {
    const { w } = await montar()
    await agregar(w).trigger('click')
    await asentar()
    const cuerpo = new DOMWrapper(document.body)
    const panel = cuerpo.get('[role="dialog"]')
    expect(panel.attributes('aria-label')).toBe('Elegir color y talla')
    expect(panel.attributes('aria-modal')).toBe('true')
    expect(document.body.style.overflow).toBe('hidden')
    expect(agregar(w).attributes('aria-expanded')).toBe('true')
    const confirmar = cuerpo.get('[data-confirmar-agregar]')
    await confirmar.trigger('click')
    expect(useCarrito().cuantas).toBe(0)
    expect(panel.text()).toContain('Elige una talla.')
    await cuerpo.get('input[type="radio"][value="M"]').setValue(true)
    await confirmar.trigger('click')
    await asentar()
    expect(useCarrito().cuantas).toBe(1)
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    expect(document.body.style.overflow).toBe('')
    expect(w.get('[data-estado-carrito]').text()).toContain('Agregaste')
    await agregar(w).trigger('click')
    await asentar()
    await cuerpo.get('[role="dialog"]').trigger('keydown', { key: 'Escape' })
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    expect(document.body.style.overflow).toBe('')
    expect(document.activeElement).toBe(agregar(w).element)
  })
  it('si la ficha no carga, no inventa: avisa y no agrega', async () => {
    vi.stubGlobal('fetch', vi.fn(async (p: Request) => (new URL(p.url).pathname.startsWith('/catalogo/playeras/') ? Response.json({}, { status: 500 }) : delMock(p))))
    const { w } = await montar()
    await agregar(w).trigger('click')
    await asentar()
    expect(useCarrito().cuantas).toBe(0)
    expect(w.get('[data-estado-carrito]').text()).toContain('No pudimos')
  })
})
