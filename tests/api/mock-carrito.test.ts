import type { AddressInfo } from 'node:net'
import { beforeEach, describe, expect, it } from 'vitest'
import { playera } from '../../mock/catalogo.ts'
import { reiniciarMock, responder, type Peticion } from '../../mock/respuestas.ts'
import { iniciarServidor } from '../../mock/servidor.ts'
import type { components } from '../../src/compartido/api/generado/esquema.d.ts'

type Esquemas = components['schemas']
const slug = playera.slug
const [a, b] = playera.variantes.map((v) => v.varianteId)
let authorization = ''
const pedir = (metodo: string, ruta: string, extra: Peticion = {}) => responder(metodo, ruta, { ...extra, cabeceras: { authorization, ...extra.cabeceras } })
const carrito = () => pedir('GET', '/carrito').cuerpo as Esquemas['CarritoDto']
const poner = (variante: string, cantidad: number) => pedir('PUT', `/carrito/lineas/${slug}/${variante}`, { cuerpo: { cantidad } })

beforeEach(() => {
  reiniciarMock()
  const r = responder('POST', '/auth/registro', { cuerpo: { correo: 'ana@ejemplo.com', contrasena: 'secreta123' } })
  authorization = `Bearer ${(r.cuerpo as Esquemas['SesionDto']).tokenAcceso}`
})

describe('mock del carrito', () => {
  it('exige sesión', () => {
    for (const [m, r] of [['GET', '/carrito'], ['DELETE', '/carrito'], ['POST', '/carrito/fusionar'], ['POST', '/envios/cotizar'], ['POST', '/pedidos']])
      expect(responder(m, r).estado).toBe(401)
  })
  it('fija, elimina y vacía líneas con precios del servidor', () => {
    expect(poner(a, 2).estado).toBe(200)
    expect(carrito().lineas[0]).toMatchObject({ disenoSlug: slug, varianteId: a, cantidad: 2, precioUnitarioMxn: 439, subtotalMxn: 878, disponible: true })
    expect(carrito().totalMxn).toBe(878)
    poner(a, 0)
    expect(carrito().lineas).toEqual([])
    poner(a, 1)
    expect(pedir('DELETE', '/carrito')).toEqual({ estado: 204 })
    expect(carrito().lineas).toEqual([])
  })
  it('rechaza cantidad fuera de rango y variante desconocida', () => {
    expect(poner(a, 11).estado).toBe(400)
    expect(poner(crypto.randomUUID(), 1).estado).toBe(400)
  })
  it('fusionar suma con tope de 10 e informa las omitidas', () => {
    poner(a, 8)
    const lineas = [{ disenoSlug: slug, varianteId: a, cantidad: 5 }, { disenoSlug: slug, varianteId: b, cantidad: 1 }, { disenoSlug: 'no-existe', varianteId: a, cantidad: 1 }]
    const r = pedir('POST', '/carrito/fusionar', { cuerpo: { lineas } }).cuerpo as Esquemas['FusionResultadoDto']
    expect(r.carrito.lineas.map((l) => l.cantidad)).toEqual([10, 1])
    expect(r.omitidas).toEqual([{ disenoSlug: 'no-existe', varianteId: a, motivo: expect.any(String) }])
  })
})

describe('mock de envío, pedidos y pago', () => {
  const lineas = [{ disenoSlug: slug, varianteId: a, cantidad: 1 }]
  const domicilio = { destinatario: 'Ana', telefono: '5512345678', calle: 'Uno 1', ciudad: 'CDMX', estado: 'CDMX', codigoPostal: '01000' }
  const crear = (clave: string, cantidad = 1) => pedir('POST', '/pedidos', { cabeceras: { 'idempotency-key': clave }, cuerpo: { lineas: [{ ...lineas[0], cantidad }], domicilio, metodoEnvioId: 'STANDARD' } })

  it('cotiza con CP de cinco dígitos', () => {
    const ok = pedir('POST', '/envios/cotizar', { cuerpo: { domicilio, lineas } })
    expect((ok.cuerpo as Esquemas['MetodoEnvioDto'][])[0].id).toBe('STANDARD')
    expect(pedir('POST', '/envios/cotizar', { cuerpo: { domicilio: { ...domicilio, codigoPostal: '1' }, lineas } }).estado).toBe(400)
  })
  it('crea el pedido de forma idempotente, vacía el carrito y permite pagarlo', () => {
    poner(a, 1)
    const uno = crear('k1')
    expect(uno.estado).toBe(201)
    expect(carrito().lineas).toEqual([])
    const id = (uno.cuerpo as Esquemas['PedidoDto']).id
    expect(crear('k1')).toMatchObject({ estado: 200, cuerpo: { id } })
    expect(crear('k1', 2).estado).toBe(409)
    expect(crear('').estado).toBe(400)
    expect(pedir('GET', `/pedidos/${id}`).estado).toBe(200)
    expect(pedir('GET', `/pedidos/${crypto.randomUUID()}`).estado).toBe(404)
    expect(pedir('POST', `/pedidos/${id}/pago`).cuerpo).toMatchObject({ url: expect.stringMatching(/^https:/) })
  })
  it.each([
    [502, 'proveedor_fallo'],
    [503, 'proveedor_saturado'],
    [504, 'proveedor_tiempo_agotado'],
  ])('simula %i con x-mock-fallo, con codigo y detail como el API', (estado, codigo) => {
    const r = pedir('POST', '/envios/cotizar', { cabeceras: { 'x-mock-fallo': String(estado) }, cuerpo: { domicilio, lineas } })
    expect(r).toMatchObject({ estado, cuerpo: { status: estado, codigo, detail: expect.stringContaining('El proveedor de impresión') } })
  })
})

it('CORS permite DELETE, Idempotency-Key y el fallo simulado', async () => {
  const servidor = await iniciarServidor(0)
  const r = await fetch(`http://localhost:${(servidor.address() as AddressInfo).port}/carrito`, { method: 'OPTIONS' })
  servidor.close()
  expect(r.headers.get('access-control-allow-methods')).toContain('DELETE')
  expect(r.headers.get('access-control-allow-headers')).toContain('idempotency-key')
  expect(r.headers.get('access-control-allow-headers')).toContain('x-mock-fallo')
})
