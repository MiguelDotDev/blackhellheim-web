import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { useSesion } from '@/entidades/sesion'
import PaginaHistorialPedidos from './PaginaHistorialPedidos.vue'

const resumen = (n: number) => ({ id: `id-${n}`, creadoUtc: '2026-01-01T03:30:00Z', estado: n === 2 ? 'Raro' : 'Enviado', totalMxn: 697, lineas: 1, piezas: 3 })
let consultas: string[]
let total: number
let fallo: number | 'red' | undefined

beforeEach(() => {
  consultas = []
  total = 23
  fallo = undefined
  vi.stubGlobal('BroadcastChannel', undefined)
  vi.stubGlobal('fetch', async (r: Request) => {
    const url = new URL(r.url)
    if (url.pathname === '/auth/inicio-sesion') return Response.json({ tokenAcceso: 't', rol: 'Cliente' })
    if (url.pathname !== '/pedidos') return Response.json({}, { status: 503 })
    consultas.push(url.search)
    if (fallo === 'red') throw new TypeError('sin red')
    if (fallo) return Response.json({}, { status: fallo })
    const pagina = Number(url.searchParams.get('pagina'))
    const tamano = Number(url.searchParams.get('tamano'))
    const elementos = Array.from({ length: Math.max(0, Math.min(tamano, total - (pagina - 1) * tamano)) }, (_, i) => resumen((pagina - 1) * tamano + i + 1))
    return Response.json({ elementos, pagina, tamano, total })
  })
  setActivePinia(createPinia())
})
afterEach(() => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

async function montar(direccion = '/pedidos') {
  await useSesion().iniciarSesion({ correo: 'a@b.c', contrasena: 'secreta123' })
  const vacio = { template: '<p />' }
  const enrutador = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/pedidos', name: 'pedidos', component: PaginaHistorialPedidos },
      { path: '/pedidos/:id', name: 'pedido', component: vacio },
      { path: '/catalogo', name: 'catalogo', component: vacio },
    ],
  })
  await enrutador.push(direccion)
  const w = mount(RouterView, { attachTo: document.body, global: { plugins: [enrutador] } })
  await flushPromises()
  return { w, enrutador }
}
type W = Awaited<ReturnType<typeof montar>>['w']
const clic = async (w: W, selector: string) => {
  await w.get(selector).trigger('click', { button: 0 })
  await flushPromises()
}

describe('historial de pedidos', () => {
  it('dos pedidos con la misma fecha y total se distinguen por un número corto en el enlace', async () => {
    total = 2
    const ids = ['d7b49046-7568-41c2-a765-d6233d75a0f3', 'cbc0f2d2-80ae-4862-9d44-15b9af1940bd']
    vi.stubGlobal('fetch', async (r: Request) => (new URL(r.url).pathname === '/auth/inicio-sesion'
      ? Response.json({ tokenAcceso: 't', rol: 'Cliente' })
      : Response.json({ elementos: ids.map((id, i) => ({ ...resumen(1), id, piezas: i + 1 })), pagina: 1, tamano: 10, total })))
    const { w } = await montar()
    const filas = w.findAll('li')
    expect(filas.map((f) => f.get('a').text().split(' del ')[0])).toEqual(['Pedido D7B49046', 'Pedido CBC0F2D2'])
    expect(filas[0].text()).toContain('1 pieza ·')
    expect(filas[1].text()).toContain('2 piezas ·')
    // El número completo sigue disponible y coincide con el del detalle.
    expect(filas[0].text()).toContain(`Número completo: ${ids[0]}`)
  })
  it('lista en el orden de la API, con estado, total, fecha y enlace con nombre', async () => {
    const { w } = await montar()
    expect(consultas).toEqual(['?pagina=1&tamano=10'])
    const filas = w.findAll('li')
    expect(filas).toHaveLength(10)
    expect(filas[0].get('a').attributes('href')).toBe('/pedidos/id-1')
    expect(filas[0].get('a').text()).toMatch(/Pedido ID-1 del 31 de diciembre de 2025/)
    expect(filas[0].text()).toContain('Enviado · $697.00')
    expect(filas[0].text()).toContain('3 piezas · Líneas: 1')
    expect(filas[1].text()).toContain('Estado no reconocido')
    expect(w.get('[role="status"]').text()).toBe('Pedidos en total: 23. Página 1 de 3.')
    expect(document.activeElement).toBe(w.get('h1').element)
  })
  it('paginar cambia la dirección y deja el foco al inicio de la lista nueva', async () => {
    const { w, enrutador } = await montar()
    expect(w.find('a[rel="prev"]').exists()).toBe(false)
    await clic(w, 'a[rel="next"]')
    expect(enrutador.currentRoute.value.query.pagina).toBe('2')
    expect(w.get('h2').text()).toBe('Página 2 de 3')
    expect(document.activeElement).toBe(w.get('h2').element)
    await clic(w, 'a[rel="next"]')
    expect(w.findAll('li')).toHaveLength(3)
    expect(w.find('a[rel="next"]').exists()).toBe(false)
    await clic(w, 'a[rel="prev"]')
    expect(w.get('h2').text()).toBe('Página 2 de 3')
  })
  it('fuera de rango: reemplaza por la última página, sin bucle', async () => {
    const { w, enrutador } = await montar('/pedidos?pagina=99')
    expect(enrutador.currentRoute.value.query.pagina).toBe('3')
    expect(consultas).toEqual(['?pagina=99&tamano=10', '?pagina=3&tamano=10'])
    expect(w.findAll('li')).toHaveLength(3)
  })
  it.each(['abc', '0', '-1', '1.5', '99999999999'])('pagina=%s se trata como la primera', async (p) => {
    await montar(`/pedidos?pagina=${p}`)
    expect(consultas).toEqual(['?pagina=1&tamano=10'])
  })
  it('vacío: lo dice y enlaza al catálogo, también desde una página alta', async () => {
    total = 0
    const { w, enrutador } = await montar('/pedidos?pagina=4')
    expect(enrutador.currentRoute.value.query.pagina).toBeUndefined()
    expect(w.get('[role="status"]').text()).toBe('Todavía no tienes pedidos.')
    expect(w.find('a[href="/catalogo"]').exists()).toBe(true)
    expect(w.find('nav').exists()).toBe(false)
  })
  it.each([['red' as const, 'No hubo respuesta'], [500, 'El servidor tuvo un problema'], [502, 'El servidor tuvo un problema'], [401, 'confirmar tu sesión']])(
    'fallo %s: alerta y reintento, sin decir que está vacío', async (f, texto) => {
      fallo = f
      const { w } = await montar()
      expect(w.get('[role="alert"]').text()).toContain(texto)
      expect(w.text()).not.toContain('Todavía no tienes pedidos')
      fallo = undefined
      await clic(w, '[data-reintentar]')
      expect(w.findAll('li')).toHaveLength(10)
      expect(document.activeElement).toBe(w.get('h1').element)
    })
  it('si falla otra página, conserva la mostrada y el reintento trae la pedida', async () => {
    const { w } = await montar()
    fallo = 503
    await clic(w, 'a[rel="next"]')
    expect(w.get('[role="alert"]').text()).toContain('No pudimos cargar la página 2')
    expect(w.get('h2').text()).toBe('Página 1 de 3')
    fallo = undefined
    await clic(w, '[data-reintentar]')
    expect(w.get('h2').text()).toBe('Página 2 de 3')
    expect(document.activeElement).toBe(w.get('h2').element)
  })
})
