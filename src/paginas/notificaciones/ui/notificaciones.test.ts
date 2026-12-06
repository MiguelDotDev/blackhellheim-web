import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { api, asentar, aviso, conSesion, preparar } from '../../../../tests/ayudas/notificaciones'
import PaginaNotificaciones from './PaginaNotificaciones.vue'

const montados: { unmount: () => void }[] = []
let enLinea = true
beforeEach(() => {
  preparar()
  enLinea = true
  vi.spyOn(navigator, 'onLine', 'get').mockImplementation(() => enLinea)
})
afterEach(() => {
  montados.splice(0).forEach((w) => w.unmount())
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})
const PEDIDO = '11111111-1111-4111-8111-111111111111'
async function montar(direccion = '/notificaciones') {
  await conSesion()
  const vacio = { template: '<p />' }
  const enrutador = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/notificaciones', name: 'notificaciones', component: PaginaNotificaciones },
      { path: '/pedidos/:id', name: 'pedido', component: vacio },
      { path: '/catalogo', name: 'catalogo', component: vacio },
    ],
  })
  await enrutador.push(direccion)
  const w = mount(RouterView, { attachTo: document.body, global: { plugins: [enrutador] } })
  montados.push(w)
  await asentar()
  return { w, enrutador }
}
const boton = (w: VueWrapper, texto: string) => w.findAll('button').find((b) => b.text() === texto)
const posts = () => api.llamadas.filter((l) => l.startsWith('POST'))

describe('bandeja de notificaciones', () => {
  it('lista con tamano=20, sin caché, título y texto como texto, no leídos marcados con palabras', async () => {
    api.lista = [
      aviso(1, { titulo: '<b>Negrita</b>', texto: '<img src=x onerror=alert(1)>' }),
      aviso(2, { leidaUtc: '2026-01-01T05:00:00Z' }),
    ]
    const { w } = await montar()
    expect(api.llamadas[0]).toBe('GET /notificaciones?pagina=1&tamano=20')
    expect(api.caches.every((c) => c === 'no-store')).toBe(true)
    const filas = w.findAll('li')
    expect(filas).toHaveLength(2)
    expect(filas[0]!.text()).toContain('<b>Negrita</b>')
    expect(filas[0]!.find('b, img').exists()).toBe(false)
    expect(filas[0]!.text()).toContain('Sin leer')
    expect(filas[1]!.text()).not.toContain('Sin leer')
    expect(w.get('[role="status"]').text()).toBe('Tienes 1 sin leer de 2 avisos. Página 1 de 1.')
    expect(document.activeElement).toBe(w.get('h1').element)
  })
  it('enlace al pedido solo si hay pedidoId', async () => {
    api.lista = [aviso(1, { pedidoId: PEDIDO }), aviso(2)]
    const { w } = await montar()
    const filas = w.findAll('li')
    expect(filas[0]!.get('a').attributes('href')).toBe(`/pedidos/${PEDIDO}`)
    expect(filas[1]!.find('a').exists()).toBe(false)
  })
  it('abrir el pedido marca el aviso como leído y navega', async () => {
    api.lista = [aviso(1, { pedidoId: PEDIDO })]
    const { w, enrutador } = await montar()
    await w.get('li a').trigger('click', { button: 0 })
    await asentar()
    expect(posts()).toEqual([`POST /notificaciones/${api.lista[0]!.id}/leer`])
    expect(enrutador.currentRoute.value.fullPath).toBe(`/pedidos/${PEDIDO}`)
  })
  it('marcar una: se quita su botón, baja el contador y el foco pasa a su título', async () => {
    api.lista = [aviso(1), aviso(2)]
    const { w } = await montar()
    await boton(w, 'Marcar como leída')!.trigger('click')
    await asentar()
    expect(posts()).toEqual([`POST /notificaciones/${api.lista[0]!.id}/leer`])
    expect(w.findAll('li')[0]!.text()).not.toContain('Sin leer')
    expect(w.findAll('button').filter((b) => b.text() === 'Marcar como leída')).toHaveLength(1)
    expect(document.activeElement).toBe(w.findAll('li')[0]!.get('h3').element)
    expect(w.get('[role="status"]').text()).toContain('Tienes 1 sin leer')
  })
  it('marcar todas: llama una vez, deja todo leído y el foco en el encabezado', async () => {
    api.lista = [aviso(1), aviso(2)]
    const { w } = await montar()
    await boton(w, 'Marcar todas como leídas')!.trigger('click')
    await asentar()
    expect(posts()).toEqual(['POST /notificaciones/leer-todas'])
    expect(w.text()).not.toContain('Sin leer')
    expect(boton(w, 'Marcar todas como leídas')).toBeUndefined()
    expect(document.activeElement).toBe(w.get('h1').element)
  })
  it('estado vacío con enlace al catálogo', async () => {
    const { w } = await montar()
    expect(w.text()).toContain('Todavía no tienes notificaciones.')
    expect(w.get('main a').attributes('href')).toBe('/catalogo')
    expect(w.find('button').exists()).toBe(false)
  })
  it('pagina de 20 en 20 con ?pagina y manda al foco al inicio de la lista nueva', async () => {
    api.lista = Array.from({ length: 25 }, (_, i) => aviso(i + 1))
    const { w, enrutador } = await montar()
    expect(w.findAll('li')).toHaveLength(20)
    await w.get('a[rel="next"]').trigger('click', { button: 0 })
    await asentar()
    expect(enrutador.currentRoute.value.fullPath).toBe('/notificaciones?pagina=2')
    expect(w.findAll('li')).toHaveLength(5)
    expect(w.find('a[rel="next"]').exists()).toBe(false)
    expect(document.activeElement?.tagName).toBe('H2')
  })
  it('error al cargar: aviso con reintentar; reintentar recupera', async () => {
    api.lista = [aviso(1)]
    api.falla['GET /notificaciones'] = 500
    const { w } = await montar()
    expect(w.get('[role="alert"]').text()).toContain('No pudimos cargar')
    delete api.falla['GET /notificaciones']
    await w.get('[data-reintentar]').trigger('click')
    await asentar()
    expect(w.find('[role="alert"]').exists()).toBe(false)
    expect(w.findAll('li')).toHaveLength(1)
  })
  it('si falla marcar, avisa y conserva el aviso sin leer', async () => {
    api.lista = [aviso(1)]
    const { w } = await montar()
    api.falla[`POST /notificaciones/${api.lista[0]!.id}/leer`] = 500
    await boton(w, 'Marcar como leída')!.trigger('click')
    await asentar()
    expect(w.get('[role="alert"]').text()).toContain('No pudimos marcar')
    expect(w.findAll('li')[0]!.text()).toContain('Sin leer')
  })
  it('sin conexión: los botones quedan deshabilitados y se avisa', async () => {
    api.lista = [aviso(1)]
    const { w } = await montar()
    enLinea = false
    window.dispatchEvent(new Event('offline'))
    await flushPromises()
    expect(w.findAll('button').every((b) => b.attributes('disabled') !== undefined)).toBe(true)
    expect(w.text()).toContain('Sin conexión')
    expect(posts()).toEqual([])
  })
  it('los botones miden al menos 44 px de alto', async () => {
    api.lista = [aviso(1)]
    const { w } = await montar()
    expect(w.findAll('button').every((b) => b.classes().includes('min-h-11'))).toBe(true)
  })
})
