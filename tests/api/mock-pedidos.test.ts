import { beforeEach, describe, expect, it } from 'vitest'
import { sembrarPedidos } from '../../mock/compra.ts'
import { reiniciarMock, responder } from '../../mock/respuestas.ts'
import type { components } from '../../src/compartido/api/generado/esquema.d.ts'

type Esquemas = components['schemas']
const registrar = (correo: string) =>
  `Bearer ${(responder('POST', '/auth/registro', { cuerpo: { correo, contrasena: 'secreta123' } }).cuerpo as Esquemas['SesionDto']).tokenAcceso}`
let authorization = ''
let ids: string[] = []
const pedir = (ruta: string, cabeceras: Record<string, string> = {}) => responder('GET', ruta, { cabeceras: { authorization, ...cabeceras } })

beforeEach(() => {
  reiniciarMock()
  authorization = registrar('ana@ejemplo.com')
  ids = sembrarPedidos((pedir('/auth/yo').cuerpo as Esquemas['PerfilDto']).id, 7)
})

describe('mock de detalle de pedido', () => {
  it('hay un pedido por estado, con líneas completas y fecha de pago solo si se pagó', () => {
    const vistos = ids.map((id) => pedir(`/pedidos/${id}`).cuerpo as Esquemas['PedidoDto'])
    expect(vistos.map((p) => p.estado)).toEqual(['PendientePago', 'Pagado', 'EnProduccion', 'Enviado', 'Entregado', 'Cancelado', 'Reembolsado'])
    expect(vistos[0].pagadoUtc).toBeNull()
    expect(vistos[1].pagadoUtc).toEqual(expect.any(String))
    expect(vistos[1].lineas[0]).toMatchObject({ disenoNombre: expect.any(String), color: expect.any(String), talla: expect.any(String) })
  })
  it('envios: siempre arreglo; el pedido enviado trae dos paquetes (uno sin url ni transportista) y el listado no los incluye', () => {
    const vistos = ids.map((id) => pedir(`/pedidos/${id}`).cuerpo as { estado: string; envios: Array<Record<string, unknown>> })
    expect(vistos.every((p) => Array.isArray(p.envios))).toBe(true)
    expect(vistos.filter((p) => p.envios.length).map((p) => p.estado)).toEqual(['Enviado', 'Entregado'])
    expect(vistos[3].envios[0]).toEqual({ transportista: 'DHL', numero: expect.any(String), url: expect.stringMatching(/^https:/), enviadoUtc: expect.any(String) })
    expect(vistos[3].envios[1]).toMatchObject({ transportista: null, url: null })
    expect(JSON.stringify(pedir('/pedidos').cuerpo)).not.toContain('envios')
  })
  it('pagar: solo el pendiente; los demás 409; x-mock-total cambia el total guardado', () => {
    const pagar = (id: string, cabeceras: Record<string, string> = {}) => responder('POST', `/pedidos/${id}/pago`, { cabeceras: { authorization, ...cabeceras } })
    expect(ids.map((id) => pagar(id).estado)).toEqual([200, 409, 409, 409, 409, 409, 409])
    pagar(ids[0], { 'x-mock-total': '750' })
    expect(pedir(`/pedidos/${ids[0]}`).cuerpo).toMatchObject({ totalMxn: 750 })
    for (const n of [400, 409, 502, 503, 504]) expect(pagar(ids[0], { 'x-mock-fallo': String(n) }).estado).toBe(n)
  })
  it('ajeno e inexistente: 404', () => {
    expect(pedir('/pedidos/no-existe').estado).toBe(404)
    authorization = registrar('otra@ejemplo.com')
    expect(pedir(`/pedidos/${ids[0]}`).estado).toBe(404)
  })
  it('sin sesión o con token caducado: 401', () => {
    expect(responder('GET', `/pedidos/${ids[0]}`).estado).toBe(401)
    expect(pedir(`/pedidos/${ids[0]}`, { 'x-mock-token': 'caducado' }).estado).toBe(401)
  })
  it.each([502, 503, 504])('x-mock-fallo %i', (n) => {
    expect(pedir(`/pedidos/${ids[0]}`, { 'x-mock-fallo': String(n) }).estado).toBe(n)
  })
})
