import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, RouterView } from 'vue-router'
import { pedidos, sembrarPedidos } from '../../../mock/compra'
import { reiniciarMock, responder } from '../../../mock/respuestas'
import { crearEnrutador } from './index'
import { useSesion } from '@/entidades/sesion'

let peticiones: Request[]
let forzar: ((r: Request) => Response | 'red' | undefined) | undefined

beforeEach(() => {
  reiniciarMock()
  peticiones = []
  forzar = undefined
  vi.stubGlobal('BroadcastChannel', undefined)
  vi.stubGlobal('fetch', async (r: Request) => {
    const url = new URL(r.url)
    if (url.pathname.startsWith('/admin')) peticiones.push(r)
    const f = forzar?.(r)
    if (f === 'red') throw new TypeError('sin red')
    if (f) return f
    const res = responder(r.method, url.pathname, { cuerpo: r.body ? await r.json() : undefined, cabeceras: { authorization: r.headers.get('authorization') ?? undefined }, consulta: Object.fromEntries(url.searchParams) })
    return new Response(res.cuerpo ? JSON.stringify(res.cuerpo) : null, { status: res.estado, headers: { 'content-type': 'application/json' } })
  })
  // jsdom no implementa los métodos de <dialog>.
  HTMLDialogElement.prototype.showModal = function () { this.open = true }
  HTMLDialogElement.prototype.close = function () { this.open = false }
  setActivePinia(createPinia())
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

const asentar = async () => {
  for (let i = 0; i < 5; i++) {
    await new Promise((r) => setTimeout(r, 5))
    await flushPromises()
  }
}
async function montar(destino: string, correo = 'admin@ejemplo.com') {
  await useSesion().registrar({ correo, contrasena: 'secreta123' })
  const enrutador = crearEnrutador(createMemoryHistory())
  await enrutador.push(destino)
  const w = mount(RouterView, { attachTo: document.body, global: { plugins: [enrutador] } })
  await asentar()
  return { w, enrutador }
}
const sembrar = () => sembrarPedidos('clienta-1')
const idEn = (estado: string) => [...pedidos.values()].find((g) => g.pedido.estado === estado)!.pedido.id
const fallo = (status: number, cuerpo: object = {}, metodo = 'GET') => (r: Request) =>
  r.url.includes('/admin/') && r.method === metodo ? Response.json(cuerpo, { status }) : undefined
const consulta = (r: Request) => Object.fromEntries(new URL(r.url).searchParams)

describe('rutas de administración', () => {
  it.each(['/admin/pedidos', '/admin/pedidos/x', '/admin/ventas'])('%s exige rol Administrador', async (destino) => {
    const { enrutador } = await montar(destino, 'ana@ejemplo.com')
    expect(enrutador.currentRoute.value.name).toBe('sin-permiso')
    expect(peticiones).toHaveLength(0)
  })
})

describe('lista de pedidos', () => {
  it('tabla con encabezados, nombres distintos por fila, sin domicilio; pagina y lleva el foco a los resultados', async () => {
    sembrar()
    const { w, enrutador } = await montar('/admin/pedidos')
    expect(w.findAll('thead th').every((t) => t.attributes('scope') === 'col')).toBe(true)
    const nombres = w.findAll('tbody th[scope="row"] a').map((a) => a.text())
    expect(nombres).toHaveLength(10)
    expect(new Set(nombres).size).toBe(10)
    expect(w.text()).not.toContain('Ana de Prueba')
    expect(peticiones[0].cache).toBe('no-store')
    await w.get('a[rel="next"]').trigger('click')
    await asentar()
    expect(enrutador.currentRoute.value.query).toEqual({ pagina: '2' })
    expect(w.get('[role="status"]').text()).toContain('Página 2 de 3')
    expect(document.activeElement?.textContent?.trim()).toBe('Resultados')
  })
  it('filtra por estado, código y solo compras desde la dirección, y mueve el foco', async () => {
    sembrar()
    const { w, enrutador } = await montar('/admin/pedidos?pagina=2')
    await w.get('select[name="estado"]').setValue('Enviado')
    await w.get('input[name="codigo"]').setValue(' ana10 ')
    await w.get('input[name="soloCompras"]').setValue(true)
    await w.get('form').trigger('submit')
    await asentar()
    expect(enrutador.currentRoute.value.query).toEqual({ estado: 'Enviado', codigo: 'ANA10', soloCompras: 'true' })
    expect(consulta(peticiones.at(-1)!)).toEqual({ pagina: '1', tamano: '10', estado: 'Enviado', codigo: 'ANA10', soloCompras: 'true' })
    expect(document.activeElement?.textContent?.trim()).toBe('Resultados')
  })
  it('código mal formado: error en el campo y sin petición', async () => {
    const { w } = await montar('/admin/pedidos')
    const antes = peticiones.length
    await w.get('input[name="codigo"]').setValue('a-1')
    await w.get('form').trigger('submit')
    await asentar()
    expect(peticiones).toHaveLength(antes)
    expect(w.get('input[name="codigo"]').attributes('aria-invalid')).toBe('true')
    expect(w.get('[role="alert"]').text()).toContain('4 a 20')
  })
  it('sin pedidos lo dice', async () => {
    const { w } = await montar('/admin/pedidos')
    expect(w.text()).toContain('Todavía no hay pedidos.')
    expect(w.find('table').exists()).toBe(false)
  })
  it.each([[401, 'Tu sesión terminó'], [403, 'no tiene permiso'], [429, 'demasiadas solicitudes'], [500, 'El servidor tuvo un problema'], [0, 'No hubo respuesta']])('fallo %s con alerta', async (estado, texto) => {
    forzar = estado ? fallo(estado) : (r) => (r.url.includes('/admin/') ? 'red' : undefined)
    const { w } = await montar('/admin/pedidos')
    expect(w.get('[role="alert"]').text().toLowerCase()).toContain(texto.toLowerCase())
    expect(w.find('[data-reintentar]').exists()).toBe(estado !== 401 && estado !== 403)
  })
})

describe('detalle y entrega', () => {
  it('muestra el domicilio solo en memoria, con no-store y sin consola ni almacenamiento', async () => {
    sembrar()
    const consolas = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) => vi.spyOn(console, m))
    const guardar = vi.spyOn(Storage.prototype, 'setItem')
    const { w } = await montar(`/admin/pedidos/${idEn('Pagado')}`)
    expect(w.get('address').text()).toContain('Ana de Prueba')
    expect(peticiones[0].cache).toBe('no-store')
    expect(guardar).not.toHaveBeenCalled()
    expect(JSON.stringify(consolas.flatMap((c) => c.mock.calls))).not.toContain('Ana de Prueba')
    expect(JSON.stringify(useSesion().$state)).not.toContain('Ana de Prueba')
    await useSesion().cerrarSesion()
    await asentar()
    expect(w.text()).not.toContain('Ana de Prueba')
  })
  it.each(['PendientePago', 'Pagado', 'EnProduccion', 'Entregado', 'Cancelado', 'Reembolsado'])('en estado %s no ofrece entregar', async (estado) => {
    sembrar()
    const { w } = await montar(`/admin/pedidos/${idEn(estado)}`)
    expect(w.find('address').exists()).toBe(true)
    expect(w.find('[data-entregar]').exists()).toBe(false)
  })
  const posts = () => peticiones.filter((r) => r.method === 'POST')
  async function abrir() {
    sembrar()
    const id = idEn('Enviado')
    const m = await montar(`/admin/pedidos/${id}`)
    await m.w.get('[data-entregar]').trigger('click')
    return { ...m, id }
  }
  it('pide confirmación: cancelar no envía; confirmar dos veces envía una y actualiza', async () => {
    const { w } = await abrir()
    expect(w.get('dialog').text()).toContain('no se puede deshacer')
    await w.get('[data-cancelar]').trigger('click')
    expect(posts()).toHaveLength(0)
    await w.get('[data-entregar]').trigger('click')
    void w.get('[data-confirmar]').trigger('click')
    await w.get('[data-confirmar]').trigger('click')
    await asentar()
    expect(posts()).toHaveLength(1)
    expect(w.get('[role="status"]').text()).toBe('Pedido marcado como entregado.')
    expect(w.find('[data-entregar]').exists()).toBe(false)
    expect(document.activeElement?.tagName).toBe('H1')
  })
  it('409: muestra el motivo del API con foco y vuelve a pedir el pedido', async () => {
    const { w, id } = await abrir()
    pedidos.get(id)!.pedido.estado = 'Entregado'
    await w.get('[data-confirmar]').trigger('click')
    await asentar()
    const aviso = w.get('[data-motivo]')
    expect(aviso.text()).toContain('No se puede marcar como entregado un pedido en estado Entregado.')
    expect(document.activeElement).toBe(aviso.element)
    expect(peticiones.filter((r) => r.method === 'GET')).toHaveLength(2)
    expect(w.find('[data-entregar]').exists()).toBe(false)
  })
  it.each([[403, 'no tiene permiso'], [404, 'ya no existe'], [429, 'demasiadas'], [500, 'No sabemos'], [0, 'No sabemos']])('entregar con fallo %s no finge éxito', async (estado, texto) => {
    const { w } = await abrir()
    forzar = (r) => (r.method !== 'POST' || !r.url.includes('/entregar') ? undefined : estado ? Response.json({}, { status: estado }) : 'red')
    await w.get('[data-confirmar]').trigger('click')
    await asentar()
    expect(w.get('[data-motivo]').text().toLowerCase()).toContain(texto.toLowerCase())
    expect(w.text()).not.toContain('Pedido marcado como entregado.')
  })
  it('entregar con la sesión caducada: quita el domicilio y pide iniciar sesión', async () => {
    const { w } = await abrir()
    forzar = (r) => (r.url.includes('/entregar') ? Response.json({}, { status: 401 }) : undefined)
    await w.get('[data-confirmar]').trigger('click')
    await asentar()
    expect(w.get('[data-fallo]').text()).toContain('Tu sesión terminó')
    expect(w.find('address').exists()).toBe(false)
  })
  it.each([[404, 'No existe ese pedido'], [403, 'no tiene permiso'], [429, 'demasiadas'], [503, 'El servidor tuvo un problema']])('detalle con fallo %s', async (estado, texto) => {
    sembrar()
    forzar = fallo(estado)
    const { w } = await montar(`/admin/pedidos/${idEn('Enviado')}`)
    expect(w.get('[data-fallo]').text().toLowerCase()).toContain(texto.toLowerCase())
    expect(w.find('address').exists()).toBe(false)
  })
})

describe('ventas', () => {
  it('con cero entregados muestra 0 y explica por qué, sin sumar', async () => {
    const { w } = await montar('/admin/ventas')
    expect(w.get('[data-entregados]').text()).toBe('0')
    expect(w.get('[data-total-entregado]').text()).toBe('$0.00')
    expect(w.get('[data-sin-ventas]').text()).toContain('ningún pedido está en estado Entregado')
  })
  it('muestra conteo y total por código tal como llegan, con enlaces distintos a sus compras', async () => {
    forzar = (r) => (r.url.endsWith('/admin/ventas') ? Response.json({ pedidosEntregados: 7, totalEntregadoMxn: 999, porCodigo: ['ANA10', 'LUZ20'].map((codigo) => ({ codigo, nombreCreadora: 'X', activo: true, pedidosEntregados: 1, totalEntregadoMxn: 11, compras: 3, totalComprasMxn: 1234.5 })) }) : undefined)
    const { w } = await montar('/admin/ventas')
    expect(w.get('[data-total-entregado]').text()).toBe('$999.00')
    expect(w.find('[data-sin-ventas]').exists()).toBe(false)
    expect(w.get('tbody tr').text()).toContain('$1,234.50')
    expect(w.findAll('tbody a').map((a) => a.text())).toEqual(['Ver compras de ANA10', 'Ver compras de LUZ20'])
    expect(w.get('tbody a').attributes('href')).toBe('/admin/pedidos?codigo=ANA10&soloCompras=true')
  })
  it.each([[401, 'Tu sesión terminó'], [403, 'no tiene permiso'], [404, 'no encontró'], [429, 'demasiadas'], [500, 'El servidor tuvo un problema'], [0, 'No hubo respuesta']])('fallo %s con alerta', async (estado, texto) => {
    forzar = estado ? fallo(estado) : (r) => (r.url.includes('/admin/') ? 'red' : undefined)
    const { w } = await montar('/admin/ventas')
    expect(w.get('[role="alert"]').text().toLowerCase()).toContain(texto.toLowerCase())
    expect(w.find('[data-entregados]').exists()).toBe(false)
  })
})
