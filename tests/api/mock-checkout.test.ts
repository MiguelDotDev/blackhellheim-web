import { beforeEach, describe, expect, it } from 'vitest'
import { playera } from '../../mock/catalogo.ts'
import { reiniciarMock, responder, type Peticion } from '../../mock/respuestas.ts'
import type { components } from '../../src/compartido/api/generado/esquema.d.ts'

type Esquemas = components['schemas']
const lineas = [{ disenoSlug: playera.slug, varianteId: playera.variantes[0].varianteId, cantidad: 1 }]
let authorization = ''
const pedir = (ruta: string, extra: Peticion) => responder('POST', ruta, { ...extra, cabeceras: { authorization, ...extra.cabeceras } })

beforeEach(() => {
  reiniciarMock()
  const r = responder('POST', '/auth/registro', { cuerpo: { correo: 'ana@ejemplo.com', contrasena: 'secreta123' } })
  authorization = `Bearer ${(r.cuerpo as Esquemas['SesionDto']).tokenAcceso}`
})

describe('mock de cotización', () => {
  it('ofrece los dos métodos reales y no exige el estado', () => {
    const r = pedir('/envios/cotizar', { cuerpo: { domicilio: { ciudad: 'Puebla', codigoPostal: '72000' }, lineas } })
    const metodos = r.cuerpo as Esquemas['MetodoEnvioDto'][]
    expect(metodos.map((m) => [m.id, m.nombre])).toEqual([['STANDARD', 'Envío estándar'], ['STANDARD_CARBON_OFFSET', 'Envío estándar con compensación de CO₂']])
  })
  it('los 400 traen detail y errores por campo como el API', () => {
    const r = pedir('/envios/cotizar', { cuerpo: { domicilio: { ciudad: ' ', codigoPostal: '1' }, lineas } })
    expect(r).toMatchObject({ estado: 400, cuerpo: { detail: expect.any(String), errores: { 'domicilio.ciudad': [expect.any(String)], 'domicilio.codigoPostal': [expect.any(String)] } } })
  })
})

describe('mock de pedidos', () => {
  const cuerpo = { domicilio: { destinatario: 'Ana', telefono: '5512345678', calle: 'Uno 1', ciudad: 'Puebla', estado: 'Puebla', codigoPostal: '72000' }, lineas, metodoEnvioId: 'STANDARD' }
  const crear = (c: unknown) => pedir('/pedidos', { cuerpo: c as Peticion['cuerpo'], cabeceras: { 'idempotency-key': 'k1' } })

  it('201 al crear, 200 con el mismo pedido al repetir y 409 con otro contenido; vacía el carrito', () => {
    responder('PUT', `/carrito/lineas/${lineas[0].disenoSlug}/${lineas[0].varianteId}`, { cuerpo: { cantidad: 1 }, cabeceras: { authorization } })
    const nuevo = crear(cuerpo)
    expect(nuevo.estado).toBe(201)
    expect(responder('GET', '/carrito', { cabeceras: { authorization } }).cuerpo).toMatchObject({ lineas: [] })
    expect(crear(cuerpo)).toMatchObject({ estado: 200, cuerpo: nuevo.cuerpo })
    expect(crear({ ...cuerpo, metodoEnvioId: 'STANDARD_CARBON_OFFSET' })).toMatchObject({ estado: 409, cuerpo: { detail: expect.any(String) } })
  })
})
