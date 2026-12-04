import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { useSesion } from '@/entidades/sesion'
import PaginaPedido from './PaginaPedido.vue'

const id = '11111111-2222-3333-4444-555555555555'
const url = 'https://checkout.blackhellheim.invalid/x'
const pedido = (estado = 'PendientePago', totalMxn = 699) => ({
  id, estado, subtotalMxn: 439, envioMxn: 260, totalMxn, metodoEnvioNombre: 'Envío estándar', creadoUtc: '2026-12-03T22:24:00Z', pagadoUtc: null, lineas: [], domicilio: {},
})
let llamadas: string[]
let detalle: () => Response
let pago: () => Response | 'red'
const asignar = vi.fn()

beforeEach(() => {
  llamadas = []
  detalle = () => Response.json(pedido())
  pago = () => Response.json({ url })
  asignar.mockClear()
  vi.stubGlobal('location', { assign: asignar })
  vi.stubGlobal('BroadcastChannel', undefined)
  vi.stubGlobal('fetch', async (r: Request) => {
    const ruta = new URL(r.url).pathname
    if (ruta === '/auth/inicio-sesion') return Response.json({ tokenAcceso: 't', rol: 'Cliente' })
    if (!ruta.startsWith('/pedidos/')) return Response.json({}, { status: 503 })
    llamadas.push(`${r.method} ${ruta}`)
    if (r.method === 'GET') return detalle()
    const res = pago()
    if (res === 'red') throw new TypeError('sin red')
    return res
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
      { path: '/pedidos/:id', name: 'pedido', component: PaginaPedido },
      { path: '/pedidos', name: 'pedidos', component: vacio },
      { path: '/catalogo', name: 'catalogo', component: vacio },
      { path: '/pago/resultado', component: vacio },
    ],
  })
  await enrutador.push(`/pedidos/${id}`)
  const w = mount(RouterView, { attachTo: document.body, global: { plugins: [enrutador] } })
  await flushPromises()
  return w
}
const pagos = () => llamadas.filter((l) => l.startsWith('POST'))

describe('pagar desde el detalle', () => {
  it.each(['Pagado', 'EnProduccion', 'Enviado', 'Entregado', 'Cancelado', 'Reembolsado', 'Raro'])('%s: sin botón', async (e) => {
    detalle = () => Response.json(pedido(e))
    expect((await montar()).find('[data-pagar]').exists()).toBe(false)
  })
  it('pendiente: doble clic hace un solo pago, relee y redirige', async () => {
    const w = await montar()
    const boton = w.get('[data-pagar]')
    expect(boton.text()).toBe('Pagar')
    void boton.trigger('click')
    await boton.trigger('click')
    await flushPromises()
    expect(llamadas).toEqual([`GET /pedidos/${id}`, `POST /pedidos/${id}/pago`, `GET /pedidos/${id}`])
    expect(asignar).toHaveBeenCalledExactlyOnceWith(url)
  })
  it('total cambiado: lo muestra, enfoca el aviso y no redirige hasta pulsar otra vez', async () => {
    const w = await montar()
    detalle = () => Response.json(pedido('PendientePago', 750))
    await w.get('[data-pagar]').trigger('click')
    await flushPromises()
    expect(asignar).not.toHaveBeenCalled()
    expect(w.get('[data-total]').text()).toBe('$750.00')
    expect(document.activeElement).toBe(w.get('[data-total-cambiado]').element)
    await w.get('[data-pagar]').trigger('click')
    await flushPromises()
    expect(asignar).toHaveBeenCalledExactlyOnceWith(url)
  })
  it.each(['http://checkout.invalid/x', 'javascript:alert(1)'])('no sigue %s', async (mala) => {
    pago = () => Response.json({ url: mala })
    const w = await montar()
    await w.get('[data-pagar]').trigger('click')
    await flushPromises()
    expect(asignar).not.toHaveBeenCalled()
    expect(w.get('[data-fallo-pago]').text()).toContain('no válida')
  })
  it.each([[400, 'No se pudo iniciar', 'Pagar'], [409, 'Detalle del conflicto', 'Pagar'], [502, 'reintentar', 'Reintentar el pago'], [503, 'reintentar', 'Reintentar el pago'], [504, 'reintentar', 'Reintentar el pago'], [0, 'No hubo respuesta', 'Reintentar el pago']])(
    'fallo %i: alerta con foco', async (n, texto, boton) => {
      pago = () => (n ? Response.json(n === 409 ? { detail: 'Detalle del conflicto' } : {}, { status: n }) : 'red')
      const w = await montar()
      await w.get('[data-pagar]').trigger('click')
      await flushPromises()
      const alerta = w.get('[data-fallo-pago]')
      expect(alerta.attributes('role')).toBe('alert')
      expect(alerta.text()).toContain(texto)
      expect(document.activeElement).toBe(alerta.element)
      expect(w.get('[data-pagar]').text()).toBe(boton)
      expect(pagos()).toHaveLength(1)
      expect(asignar).not.toHaveBeenCalled()
    })
})

describe('aviso de pago pendiente', () => {
  const texto = 'Algunos métodos de pago, como OXXO, tardan en confirmarse'
  it('pendiente: lo explica en una región status, sin afirmar el método usado ni robar el foco', async () => {
    const w = await montar()
    const aviso = w.get('[data-aviso-pendiente]')
    expect(aviso.attributes('role')).toBe('status')
    expect(aviso.text()).toContain(texto)
    expect(aviso.text()).toContain('Si tu ficha de pago venció, puedes pagar de nuevo')
    expect(aviso.text()).not.toMatch(/tu pago con OXXO|pagaste con OXXO/i)
    expect(document.activeElement?.tagName).toBe('H1')
  })
  it.each(['Pagado', 'Cancelado'])('%s: sin el aviso', async (e) => {
    detalle = () => Response.json(pedido(e))
    expect((await montar()).text()).not.toContain(texto)
  })
})
