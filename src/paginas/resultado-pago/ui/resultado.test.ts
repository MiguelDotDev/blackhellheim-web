import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { useSesion } from '@/entidades/sesion'
import PaginaPagoCancelado from './PaginaPagoCancelado.vue'
import PaginaResultadoPago from './PaginaResultadoPago.vue'

const id = '11111111-2222-3333-4444-555555555555'
const pedido = (estado: string) => Response.json({ id, estado, totalMxn: 700 })
let consultas: string[]
/** Respuesta de cada consulta del pedido, por número de consulta (desde 0). */
let responderPedido: (n: number) => Response | 'red'
let conRefresco: boolean

beforeEach(() => {
  vi.useFakeTimers()
  consultas = []
  conRefresco = true
  responderPedido = () => pedido('Pagado')
  vi.stubGlobal('BroadcastChannel', undefined)
  vi.stubGlobal('fetch', async (r: Request) => {
    const ruta = new URL(r.url).pathname
    if (ruta === '/auth/inicio-sesion' || (ruta === '/auth/renovar' && conRefresco)) return Response.json({ tokenAcceso: 't', rol: 'Cliente' })
    if (!ruta.startsWith('/pedidos/')) return Response.json({}, { status: 401 })
    consultas.push(`${r.method} ${ruta}`)
    const res = responderPedido(consultas.length - 1)
    if (res === 'red') throw new TypeError('sin red')
    return res
  })
  setActivePinia(createPinia())
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

const avanzar = async (ms = 0) => {
  await vi.advanceTimersByTimeAsync(ms)
  await flushPromises()
}
async function montar(direccion = `/pago/resultado?pedido=${id}`, sesion = true) {
  if (sesion) await useSesion().iniciarSesion({ correo: 'a@b.c', contrasena: 'secreta123' })
  const vacio = { template: '<p />' }
  const enrutador = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/pago/resultado', component: PaginaResultadoPago },
      { path: '/pago/cancelado', component: PaginaPagoCancelado },
      { path: '/pedidos/:id', name: 'pedido', component: vacio },
      ...['pedidos', 'carrito', 'catalogo', 'acceso'].map((name) => ({ path: `/${name}`, name, component: vacio })),
    ],
  })
  await enrutador.push(direccion)
  const w = mount(RouterView, { attachTo: document.body, global: { plugins: [enrutador] } })
  await avanzar()
  return { w, enrutador }
}
type W = Awaited<ReturnType<typeof montar>>['w']
const estado = (w: W) => w.get('[role="status"]').text()

describe('resultado del pago', () => {
  it('pagado según el API: total, foco en el título y sin botón de pagar', async () => {
    const { w } = await montar()
    expect(consultas).toEqual([`GET /pedidos/${id}`])
    expect(estado(w)).toBe('Pago confirmado. Tu pedido está pagado.')
    expect(w.get('[data-total]').text()).toContain('700')
    expect(document.activeElement).toBe(w.get('h1').element)
    expect(w.find('[data-pagar]').exists()).toBe(false)
    expect(w.find(`a[href="/pedidos/${id}"]`).exists()).toBe(true)
  })
  it.each([
    ['EnProduccion', 'en producción'], ['Enviado', 'enviado'], ['Entregado', 'entregado'],
    ['Cancelado', 'está cancelado'], ['Reembolsado', 'está reembolsado'], ['Raro', 'Estado no reconocido.'],
  ])('estado %s', async (e, texto) => {
    responderPedido = () => pedido(e)
    expect(estado((await montar()).w)).toContain(texto)
  })
  it('la dirección no decide: /pago/resultado con PendientePago nunca dice pagado', async () => {
    responderPedido = () => pedido('PendientePago')
    const { w } = await montar(`/pago/resultado?pedido=${id}&pago=exito&estado=Pagado`)
    expect(estado(w)).toContain('Confirmando el pago')
    expect(w.text()).not.toContain('Pago confirmado')
  })
  it('reintenta a 1, 2, 4 y 8 s, se detiene en 5 consultas y no afirma nada; permite consultar de nuevo', async () => {
    responderPedido = () => pedido('PendientePago')
    const { w } = await montar()
    for (const [i, ms] of [1000, 2000, 4000, 8000].entries()) {
      await avanzar(ms - 1)
      expect(consultas).toHaveLength(i + 1)
      await avanzar(1)
      expect(consultas).toHaveLength(i + 2)
    }
    await avanzar(60_000)
    expect(consultas).toHaveLength(5)
    expect(estado(w)).toContain('no podemos decir si se completó o no')
    expect(w.find('[data-pagar]').exists()).toBe(false)
    responderPedido = () => pedido('Pagado')
    await w.get('[data-consultar]').trigger('click')
    await avanzar()
    expect(estado(w)).toContain('Pago confirmado')
  })
  it('el webhook llega durante la espera', async () => {
    responderPedido = (n) => pedido(n < 2 ? 'PendientePago' : 'Pagado')
    const { w } = await montar()
    await avanzar(3000)
    expect(estado(w)).toContain('Pago confirmado')
    await avanzar(60_000)
    expect(consultas).toHaveLength(3)
  })
  it('un fallo intermedio se reintenta', async () => {
    responderPedido = (n) => (n === 0 ? 'red' : n === 1 ? Response.json({}, { status: 503 }) : pedido('Pagado'))
    const { w } = await montar()
    await avanzar(3000)
    expect(estado(w)).toContain('Pago confirmado')
    expect(w.find('[role="alert"]').exists()).toBe(false)
  })
  it('sin conexión: alerta tras agotar y consulta al recuperar la red', async () => {
    responderPedido = () => 'red'
    const { w } = await montar()
    await avanzar(15_000)
    expect(w.get('[role="alert"]').text()).toContain('No hay conexión')
    responderPedido = () => pedido('Pagado')
    dispatchEvent(new Event('online'))
    await avanzar()
    expect(estado(w)).toContain('Pago confirmado')
  })
  it('404: sin insistir', async () => {
    responderPedido = () => Response.json({}, { status: 404 })
    const { w } = await montar()
    await avanzar(60_000)
    expect(consultas).toHaveLength(1)
    expect(w.get('[role="alert"]').text()).toContain('No encontramos ese pedido')
  })
  it('al salir de la página se detienen las consultas', async () => {
    responderPedido = () => pedido('PendientePago')
    const { w } = await montar()
    w.unmount()
    await avanzar(60_000)
    expect(consultas).toHaveLength(1)
  })
  it.each(['', '?pedido=', '?pedido=..', '?pedido=abc', `?pedido=${id}&pedido=${id}`])('sin pedido válido (%j): lo explica y no consulta', async (q) => {
    const { w } = await montar(`/pago/resultado${q}`)
    expect(w.text()).toContain('no indica un pedido válido')
    expect(consultas).toHaveLength(0)
    expect(document.activeElement).toBe(w.get('h1').element)
  })
  it('sin sesión: lo explica, no consulta y el enlace de acceso conserva el destino', async () => {
    const { w } = await montar(undefined, false)
    expect(w.text()).toContain('Inicia sesión para consultar')
    expect(consultas).toHaveLength(0)
    const enlace = w.findAll('a').find((a) => a.text() === 'Iniciar sesión')!
    expect(decodeURIComponent(enlace.attributes('href')!)).toBe(`/acceso?destino=/pago/resultado?pedido=${id}`)
  })
  it('sin sesión por falta de red: al volver la red renueva y consulta', async () => {
    const { w } = await montar(undefined, false)
    dispatchEvent(new Event('online'))
    await avanzar()
    expect(estado(w)).toContain('Pago confirmado')
  })
})

describe('pago cancelado', () => {
  const direccion = `/pago/cancelado?pedido=${id}`
  it('pendiente: lo dice el API, una sola consulta, ofrece pagar y enlaza al carrito', async () => {
    responderPedido = () => pedido('PendientePago')
    const { w } = await montar(direccion)
    await avanzar(60_000)
    expect(consultas).toHaveLength(1)
    expect(estado(w)).toBe('Tu pedido está pendiente de pago.')
    expect(w.find('[data-pagar]').exists()).toBe(true)
    expect(w.find('a[href="/carrito"]').exists()).toBe(true)
    expect(w.find('a[href="/pedidos"]').exists()).toBe(true)
    expect(w.find(`a[href="/pedidos/${id}"]`).exists()).toBe(true)
  })
  it('si el API dice pagado, la ruta «cancelado» no lo contradice ni ofrece pagar', async () => {
    const { w } = await montar(direccion)
    expect(estado(w)).toContain('Pago confirmado')
    expect(w.find('[data-pagar]').exists()).toBe(false)
  })
})
