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
