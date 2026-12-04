import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { useSesion } from '@/entidades/sesion'
import PaginaHistorialPedidos from './PaginaHistorialPedidos.vue'

const url = 'https://checkout.blackhellheim.invalid/x'
const creadoUtc = '2026-12-03T22:24:00Z'
/** Dos pendientes creados en el mismo minuto y uno pagado. */
const resumen = (id: string, estado: string) => ({ id, creadoUtc, estado, totalMxn: 699, lineas: 1, piezas: 1 })
const lista = [resumen('a', 'PendientePago'), resumen('b', 'PendientePago'), resumen('c', 'Pagado')]
let llamadas: string[]
let detalle: (id: string) => Response
let pago: () => Response
const asignar = vi.fn()

beforeEach(() => {
  llamadas = []
  detalle = (id) => Response.json({ ...resumen(id, 'PendientePago'), lineas: [] })
  pago = () => Response.json({ url })
  asignar.mockClear()
  vi.stubGlobal('location', { assign: asignar })
  vi.stubGlobal('BroadcastChannel', undefined)
  vi.stubGlobal('fetch', async (r: Request) => {
    const u = new URL(r.url)
    if (u.pathname === '/auth/inicio-sesion') return Response.json({ tokenAcceso: 't', rol: 'Cliente' })
    if (!u.pathname.startsWith('/pedidos')) return Response.json({}, { status: 503 })
    llamadas.push(`${r.method} ${u.pathname}`)
    const pagina = Number(u.searchParams.get('pagina'))
    if (u.pathname === '/pedidos') return Response.json({ elementos: pagina === 1 ? lista : [resumen('d', 'PendientePago')], pagina, tamano: 10, total: 11 })
    return r.method === 'GET' ? detalle(u.pathname.split('/')[2]) : pago()
  })
  setActivePinia(createPinia())
})
afterEach(() => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

async function montar() {
  await useSesion().iniciarSesion({ correo: 'a@b.c', contrasena: 'secreta123' })
  const vacio = { template: '<p />' }
  const enrutador = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/pedidos', name: 'pedidos', component: PaginaHistorialPedidos },
      { path: '/pedidos/:id', name: 'pedido', component: vacio },
      { path: '/catalogo', name: 'catalogo', component: vacio },
      { path: '/pago/resultado', component: vacio },
    ],
  })
  await enrutador.push('/pedidos')
  const w = mount(RouterView, { attachTo: document.body, global: { plugins: [enrutador] } })
  await flushPromises()
  return w
}

describe('pagar desde el historial', () => {
  it('solo consulta y ofrece pagar en las filas pendientes, con nombres distintos', async () => {
    const w = await montar()
    expect(llamadas).toEqual(['GET /pedidos', 'GET /pedidos/a', 'GET /pedidos/b'])
    const nombres = w.findAll('[data-pagar]').map((b) => b.text())
    expect(nombres).toHaveLength(2)
    expect(new Set(nombres).size).toBe(2)
    expect(nombres[0]).toMatch(/^Pagar, pedido del 3 de diciembre de 2026.*número a$/)
    expect(w.findAll('[data-pagar] .sr-only')).toHaveLength(2)
    expect(document.activeElement).toBe(w.get('h1').element)
  })
  it('si el detalle ya no dice pendiente, no ofrece pagar y muestra su estado', async () => {
    detalle = (id) => Response.json(resumen(id, 'Pagado'))
    const w = await montar()
    expect(w.find('[data-pagar]').exists()).toBe(false)
    expect(w.findAll('li')[0].text()).toContain('Pagado · $699.00')
  })
  it('si no se puede comprobar, no ofrece pagar y lo dice', async () => {
    detalle = () => Response.json({}, { status: 503 })
    const w = await montar()
    expect(w.find('[data-pagar]').exists()).toBe(false)
    expect(w.findAll('[data-sin-comprobar]')).toHaveLength(2)
    expect(w.findAll('li')).toHaveLength(3)
  })
  it('doble clic: un solo pago de esa fila y redirige', async () => {
    const w = await montar()
    const boton = w.findAll('[data-pagar]')[1]
    void boton.trigger('click')
    await boton.trigger('click')
    await flushPromises()
    expect(llamadas.filter((l) => l.startsWith('POST'))).toEqual(['POST /pedidos/b/pago'])
    expect(asignar).toHaveBeenCalledExactlyOnceWith(url)
  })
  it('total cambiado: la fila muestra el nuevo y pide pulsar otra vez', async () => {
    const w = await montar()
    detalle = (id) => Response.json({ ...resumen(id, 'PendientePago'), totalMxn: 750 })
    await w.findAll('[data-pagar]')[0].trigger('click')
    await flushPromises()
    expect(asignar).not.toHaveBeenCalled()
    expect(w.findAll('li')[0].text()).toContain('Pendiente de pago · $750.00')
    expect(document.activeElement).toBe(w.get('[data-total-cambiado]').element)
  })
  it.each([400, 409, 502, 503, 504])('fallo %i: la alerta queda en su fila y con foco', async (n) => {
    pago = () => Response.json({}, { status: n })
    const w = await montar()
    await w.findAll('[data-pagar]')[0].trigger('click')
    await flushPromises()
    expect(w.findAll('[data-fallo-pago]')).toHaveLength(1)
    expect(document.activeElement).toBe(w.findAll('li')[0].get('[data-fallo-pago]').element)
    expect(w.findAll('[data-pagar]')[0].text()).toContain(n >= 500 ? 'Reintentar el pago, pedido del' : 'Pagar, pedido del')
  })
  it('paginar sigue llevando el foco al inicio de la lista, también con botones que llegan después', async () => {
    const w = await montar()
    await w.get('a[rel="next"]').trigger('click', { button: 0 })
    await flushPromises()
    expect(w.findAll('[data-pagar]')).toHaveLength(1)
    expect(document.activeElement).toBe(w.get('h2').element)
  })
})
