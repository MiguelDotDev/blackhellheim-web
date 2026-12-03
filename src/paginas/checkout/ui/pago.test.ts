import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { asentar, conSesion, llenar, montar, peticiones, preparar } from './ayudas'

const asignar = vi.fn()
beforeEach(() => {
  preparar()
  asignar.mockReset()
  vi.stubGlobal('location', { assign: asignar })
})
afterEach(() => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})
const pagos = () => peticiones.filter((p) => p.ruta.endsWith('/pago'))

async function hastaPagar(respuesta?: () => Response | Promise<Response>) {
  const real = globalThis.fetch
  vi.stubGlobal('fetch', async (r: Request) => {
    if (!respuesta || !r.url.endsWith('/pago')) return real(r)
    peticiones.push({ clave: 'POST pago', ruta: new URL(r.url).pathname, cuerpo: undefined })
    return respuesta()
  })
  await conSesion()
  const { w, enrutador } = await montar()
  await llenar(w)
  await w.get('input[value="STANDARD"]').setValue()
  await w.get('[data-crear-pedido]').trigger('click')
  await asentar()
  return { w, enrutador }
}
type W = Awaited<ReturnType<typeof montar>>['w']
async function pulsar(w: W) {
  await w.get('[data-pagar]').trigger('click')
  await asentar()
}

describe('checkout: pagar', () => {
  it('pide la sesión de pago y redirige a la dirección devuelta; no vuelve a llamar', async () => {
    const { w } = await hastaPagar()
    const boton = w.get('[data-pagar]')
    void boton.trigger('click')
    await boton.trigger('click')
    await asentar()
    await pulsar(w)
    expect(pagos()).toHaveLength(1)
    expect(asignar).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(/^https:\/\/checkout\./))
    expect(boton.attributes('aria-disabled')).toBe('true')
    expect(w.get('[data-estado-pago]').text()).toBe('Abriendo la página de pago…')
  })
  it('si el total guardado cambió al crear la sesión, lo muestra y espera un segundo clic', async () => {
    const { w } = await hastaPagar()
    const real = globalThis.fetch
    vi.stubGlobal('fetch', async (r: Request) => {
      const res = await real(r)
      return r.method === 'GET' && /\/pedidos\/[^/]+$/.test(r.url) ? Response.json({ ...(await res.json()), totalMxn: 999.99 }) : res
    })
    await pulsar(w)
    expect(asignar).not.toHaveBeenCalled()
    const cambio = w.get('[data-total-cambiado]')
    expect(cambio.text()).toContain('$999.99')
    expect(document.activeElement).toBe(cambio.element)
    expect(w.get('[data-total]').text()).toContain('$999.99')
    await pulsar(w)
    expect(asignar).toHaveBeenCalledOnce()
  })
  it('si no se puede releer el pedido, redirige igual', async () => {
    const { w } = await hastaPagar()
    const real = globalThis.fetch
    vi.stubGlobal('fetch', async (r: Request) => (r.method === 'GET' && r.url.includes('/pedidos/') ? Response.json({}, { status: 500 }) : real(r)))
    await pulsar(w)
    expect(asignar).toHaveBeenCalledOnce()
  })
  it('al restaurar la página desde el historial se puede volver a pagar', async () => {
    const { w } = await hastaPagar()
    await pulsar(w)
    dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }))
    await pulsar(w)
    expect(pagos()).toHaveLength(2)
  })
  it.each(['http://pago.ejemplo.com', 'javascript:alert(1)', '/relativa', ''])('no redirige a %j', async (url) => {
    const { w } = await hastaPagar(() => Response.json({ url, expiraUtc: '' }))
    await pulsar(w)
    expect(asignar).not.toHaveBeenCalled()
    expect(w.get('[data-fallo-pago]').text()).toContain('no válida')
  })
  it.each([
    [409, 'Ya hay una ficha pendiente.', 'Pagar', true],
    [400, 'Una línea ya no está.', 'Pagar', false],
    [502, 'Falló la pasarela.', 'Reintentar el pago', false],
    [503, 'No disponible.', 'Reintentar el pago', false],
    [504, 'Tardó demasiado.', 'Reintentar el pago', false],
  ])('%i: alerta con foco, texto del botón y enlace al estado', async (status, detail, texto, enlace) => {
    const { w } = await hastaPagar(() => Response.json({ detail }, { status }))
    await pulsar(w)
    const aviso = w.get('[data-fallo-pago]')
    expect(aviso.attributes('role')).toBe('alert')
    expect(aviso.text()).toContain(detail)
    expect(aviso.text()).not.toContain('carrito')
    expect(aviso.find('a').exists()).toBe(enlace)
    expect(document.activeElement).toBe(aviso.element)
    expect(w.get('[data-pagar]').text()).toBe(texto)
    expect(w.get('[data-pagar]').attributes('aria-disabled')).toBe('false')
    expect(asignar).not.toHaveBeenCalled()
    await pulsar(w)
    expect(pagos()).toHaveLength(2)
  })
  it('sin red: permite reintentar', async () => {
    const { w } = await hastaPagar(() => Promise.reject(new TypeError('sin red')))
    await pulsar(w)
    expect(w.get('[data-fallo-pago]').text()).toContain('conexión')
    expect(w.get('[data-pagar]').text()).toBe('Reintentar el pago')
  })
  it('si se abandona el resumen con la petición en vuelo, no redirige', async () => {
    let soltar!: (r: Response) => void
    const { w } = await hastaPagar(() => new Promise<Response>((r) => (soltar = r)))
    await pulsar(w)
    await w.get('[data-cambiar-envio]').trigger('click')
    soltar(Response.json({ url: 'https://pago.ejemplo.com', expiraUtc: '' }))
    await asentar()
    expect(asignar).not.toHaveBeenCalled()
  })
})
