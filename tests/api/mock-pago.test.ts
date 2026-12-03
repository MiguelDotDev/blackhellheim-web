import { beforeEach, describe, expect, it } from 'vitest'
import { playera } from '../../mock/catalogo.ts'
import { reiniciarMock, responder } from '../../mock/respuestas.ts'
import type { components } from '../../src/compartido/api/generado/esquema.d.ts'

type Esquemas = components['schemas']
let authorization = ''
let id = ''
const llamar = (metodo: string, ruta: string, cabeceras: Record<string, string> = {}) => responder(metodo, ruta, { cabeceras: { authorization, ...cabeceras } })

beforeEach(() => {
  reiniciarMock()
  const s = responder('POST', '/auth/registro', { cuerpo: { correo: 'ana@ejemplo.com', contrasena: 'secreta123' } })
  authorization = `Bearer ${(s.cuerpo as Esquemas['SesionDto']).tokenAcceso}`
  const p = responder('POST', '/pedidos', {
    cabeceras: { authorization, 'idempotency-key': 'k' },
    cuerpo: {
      domicilio: { destinatario: 'Ana', telefono: '5512345678', calle: 'Uno 1', ciudad: 'Puebla', estado: 'Puebla', codigoPostal: '72000' },
      lineas: [{ disenoSlug: playera.slug, varianteId: playera.variantes[0].varianteId, cantidad: 1 }], metodoEnvioId: 'STANDARD',
    },
  })
  id = (p.cuerpo as Esquemas['PedidoDto']).id
})

describe('mock de pago', () => {
  it('crea la sesión y la repite igual', () => {
    const r = llamar('POST', `/pedidos/${id}/pago`)
    expect(r).toMatchObject({ estado: 200, cuerpo: { url: expect.stringMatching(/^https:/) } })
    expect((llamar('POST', `/pedidos/${id}/pago`).cuerpo as Esquemas['SesionPagoDto']).url).toBe((r.cuerpo as Esquemas['SesionPagoDto']).url)
  })
  it.each([400, 409, 502, 503, 504])('x-mock-fallo %i', (n) => {
    expect(llamar('POST', `/pedidos/${id}/pago`, { 'x-mock-fallo': String(n) })).toMatchObject({ estado: n, cuerpo: { detail: expect.any(String) } })
  })
  it('x-mock-estado cambia el pedido de forma persistente y entonces pagar da 409', () => {
    llamar('GET', `/pedidos/${id}`, { 'x-mock-estado': 'Pagado' })
    expect(llamar('GET', `/pedidos/${id}`)).toMatchObject({ cuerpo: { estado: 'Pagado' } })
    expect(llamar('POST', `/pedidos/${id}/pago`).estado).toBe(409)
  })
  it('sin sesión 401; pedido inexistente 404', () => {
    expect(responder('POST', `/pedidos/${id}/pago`).estado).toBe(401)
    expect(llamar('POST', '/pedidos/otro/pago').estado).toBe(404)
  })
})
