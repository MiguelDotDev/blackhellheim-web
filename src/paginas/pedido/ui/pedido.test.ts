import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, RouterView, createRouter } from 'vue-router'
import { useSesion } from '@/entidades/sesion'
import PaginaPedido from './PaginaPedido.vue'

const id = '11111111-2222-3333-4444-555555555555'
const pedido = (extra: object = {}) => ({
  id, estado: 'Pagado', subtotalMxn: 878, envioMxn: 258, totalMxn: 1136, metodoEnvioNombre: 'Envío estándar',
  creadoUtc: '2026-01-01T03:30:00Z', pagadoUtc: '2026-01-01T04:00:00Z',
  lineas: [{ disenoSlug: 'd', disenoNombre: 'Playera Hel', varianteId: 'v', color: 'Negro', talla: 'M', cantidad: 2, precioUnitarioMxn: 439 }],
  domicilio: { destinatario: 'Ana', telefono: '5512345678', calle: 'Uno 1', ciudad: 'Puebla', estado: 'Puebla', codigoPostal: '72000' },
  ...extra,
})
let consultas: string[]
let responder: () => Response | 'red'

beforeEach(() => {
  consultas = []
  responder = () => Response.json(pedido())
  vi.stubGlobal('BroadcastChannel', undefined)
  vi.stubGlobal('fetch', async (r: Request) => {
    const ruta = new URL(r.url).pathname
    if (ruta === '/auth/inicio-sesion') return Response.json({ tokenAcceso: 't', rol: 'Cliente' })
    // Renovación que falla sin cerrar la sesión (si fuera 401, `arrancar` llevaría a /acceso).
    if (ruta === '/auth/renovar') return Response.json({}, { status: 503 })
    if (!ruta.startsWith('/pedidos/')) return Response.json({}, { status: 401 })
    consultas.push(ruta)
    const res = responder()
    if (res === 'red') throw new TypeError('sin red')
    return res
  })
  setActivePinia(createPinia())
})
afterEach(() => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

async function montar(direccion = `/pedidos/${id}`) {
  await useSesion().iniciarSesion({ correo: 'a@b.c', contrasena: 'secreta123' })
  const enrutador = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/pedidos/:id', name: 'pedido', component: PaginaPedido }, { path: '/pedidos', name: 'pedidos', component: { template: '<p />' } }, { path: '/catalogo', name: 'catalogo', component: { template: '<p />' } }],
  })
  await enrutador.push(direccion)
  const w = mount(RouterView, { attachTo: document.body, global: { plugins: [enrutador] } })
  await flushPromises()
  return w
}

describe('detalle del pedido', () => {
  it('muestra el código de creadora solo si viene en la respuesta', async () => {
    responder = () => Response.json(pedido({ codigoCreadora: 'ANA10' }))
    const w = await montar()
    expect(w.get('[data-codigo-creadora]').text()).toBe('ANA10')
    w.unmount()
    responder = () => Response.json(pedido({ codigoCreadora: null }))
    const sin = await montar()
    expect(sin.find('[data-codigo-creadora]').exists()).toBe(false)
    expect(sin.text()).not.toContain('Código de creadora')
  })
  it('muestra lo que trae el contrato, con foco en el título y estado anunciado', async () => {
    const w = await montar()
    expect(consultas).toEqual([`/pedidos/${id}`])
    for (const texto of [id, 'Playera Hel', 'Color: Negro', 'Talla: M', 'Cantidad: 2', '$439.00', '$878.00', '$258.00', '$1,136.00', 'Envío estándar', 'Uno 1', 'Puebla, Puebla, 72000', '31 de diciembre de 2025'])
      expect(w.text()).toContain(texto)
    expect(w.get('[role="status"]').text()).toBe('Estado del pedido: Pagado.')
    expect(document.activeElement).toBe(w.get('h1').element)
    expect(w.text()).not.toMatch(/en camino|guía pendiente/i)
  })
  it('sin fecha de pago no la inventa; estado desconocido: genérico', async () => {
    responder = () => Response.json(pedido({ pagadoUtc: null, estado: 'Raro' }))
    const w = await montar()
    expect(w.find('[data-pagado]').exists()).toBe(false)
    expect(w.get('[data-estado]').text()).toBe('Estado no reconocido')
    expect(w.text()).not.toContain('Raro')
  })
  it('ajeno o inexistente (404) y id imposible: el mismo mensaje', async () => {
    responder = () => Response.json({}, { status: 404 })
    const ajeno = (await montar()).get('[role="alert"]').text()
    document.body.innerHTML = ''
    const imposible = await montar('/pedidos/abc')
    expect(imposible.get('[role="alert"]').text()).toBe(ajeno)
    expect(ajeno).toBe('No encontramos ese pedido en tu cuenta.')
    expect(consultas).toHaveLength(1)
  })
  it.each([['red' as const, 'No hubo respuesta'], [500, 'El servidor tuvo un problema'], [503, 'El servidor tuvo un problema'], [401, 'confirmar tu sesión']])(
    'fallo %s: alerta, reintento y el foco no se pierde', async (fallo, texto) => {
      responder = () => (fallo === 'red' ? 'red' : Response.json({}, { status: fallo }))
      const w = await montar()
      expect(w.get('[role="alert"]').text()).toContain(texto)
      responder = () => Response.json(pedido())
      await w.get('[data-reintentar]').trigger('click')
      await flushPromises()
      expect(w.find('[role="alert"]').exists()).toBe(false)
      expect(w.get('[data-total]').text()).toBe('$1,136.00')
      expect(document.activeElement).toBe(w.get('h1').element)
    })
  it('anuncia la carga', async () => {
    responder = () => new Response(new ReadableStream(), { headers: { 'content-type': 'application/json' } })
    expect((await montar()).get('[role="status"]').text()).toBe('Consultando tu pedido…')
  })

  describe('seguimiento del envío', () => {
    const envio = (extra: object = {}) => ({ transportista: 'DHL', numero: 'GUIA123', url: 'https://rastreo.ejemplo.com/GUIA123', enviadoUtc: '2026-01-02T03:30:00Z', ...extra })
    const ver = async (envios?: unknown) => {
      responder = () => Response.json(pedido({ estado: 'Enviado', ...(envios === undefined ? {} : { envios }) }))
      return montar()
    }
    it.each([[[]], [undefined]])('sin envíos (%j) no hay sección ni texto de guía pendiente', async (envios) => {
      const w = await ver(envios)
      expect(w.find('[data-seguimiento]').exists()).toBe(false)
      expect(w.text()).not.toMatch(/seguimiento del envío|guía pendiente/i)
    })
    it('un paquete: paquetería, guía, fecha en hora de México y enlace externo seguro', async () => {
      const w = await ver([envio()])
      const t = w.findAll('[data-envio]')
      expect(t).toHaveLength(1)
      expect(w.get('[data-seguimiento] h2').text()).toBe('Seguimiento del envío')
      expect(t[0].text()).toContain('DHL')
      expect(t[0].text()).toContain('GUIA123')
      expect(t[0].text()).toMatch(/1 de enero de 2026/)
      const a = t[0].get('a')
      expect(a.attributes()).toMatchObject({ href: 'https://rastreo.ejemplo.com/GUIA123', target: '_blank', rel: 'noopener noreferrer' })
      expect(a.text()).toBe('Rastrear paquete con DHL, guía GUIA123 (se abre en otra pestaña)')
      expect(a.classes()).toContain('min-h-11')
    })
    it('dos paquetes, en el orden en que llegan', async () => {
      const w = await ver([envio({ numero: 'UNO' }), envio({ numero: 'DOS', transportista: 'Estafeta' })])
      expect(w.findAll('[data-envio]').map((e) => e.text())).toEqual([expect.stringContaining('UNO'), expect.stringContaining('DOS')])
    })
    it('url null: sin enlace, solo la guía', async () => {
      const w = await ver([envio({ url: null })])
      expect(w.get('[data-envio]').find('a').exists()).toBe(false)
      expect(w.get('[data-envio]').text()).toContain('GUIA123')
    })
    it.each(['http://rastreo.ejemplo.com/x', 'javascript:alert(1)', 'no es una url'])('url no https (%s): sin enlace', async (url) => {
      const w = await ver([envio({ url })])
      expect(w.get('[data-envio]').find('a').exists()).toBe(false)
    })
    it('transportista null: «Paquetería no indicada»', async () => {
      const w = await ver([envio({ transportista: null })])
      expect(w.get('[data-envio]').text()).toContain('Paquetería no indicada')
      expect(w.get('[data-envio] a').text()).toContain('Rastrear paquete, guía GUIA123')
    })
    it('número y fecha ausentes no rompen la página', async () => {
      const w = await ver([{ transportista: null, numero: null, url: null, enviadoUtc: 'basura' }])
      expect(w.get('[data-envio]').text()).toMatch(/Guía no indicada/)
      expect(w.get('[data-envio]').text()).toMatch(/Fecha no disponible/)
    })
    it('«Enviado» se ve en el estado del detalle', async () => {
      const w = await ver([envio()])
      expect(w.get('[data-estado]').text()).toBe('Enviado')
    })
  })
})
