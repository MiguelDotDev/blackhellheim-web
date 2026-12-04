import { beforeEach, describe, expect, it } from 'vitest'
import { reiniciarMock, responder } from '../../mock/respuestas.ts'

beforeEach(reiniciarMock)
const sesion = (correo: string) => {
  const r = responder('POST', '/auth/registro', { cuerpo: { correo, contrasena: 'secreta123' } })
  return { authorization: `Bearer ${(r.cuerpo as { tokenAcceso: string }).tokenAcceso}` }
}
const validar = (cabeceras: Record<string, string>, codigo: string) => responder('POST', '/codigos-creadora/validar', { cuerpo: { codigo }, cabeceras })

describe('mock de códigos de creadora', () => {
  it('valida con sesión: normaliza, rechaza el inactivo y limita a 10 por minuto', () => {
    expect(validar({}, 'ANA10').estado).toBe(401)
    const c = sesion('ana@ejemplo.com')
    expect(validar(c, ' ana10 ').cuerpo).toEqual({ codigo: 'ANA10' })
    expect(validar(c, 'VIEJO1').cuerpo).toMatchObject({ errores: { codigo: ['Ese código no está disponible.'] } })
    for (let i = 0; i < 8; i++) validar(c, 'ANA10')
    expect(validar(c, 'ANA10')).toMatchObject({ estado: 429, cuerpo: { codigo: 'demasiadas_solicitudes', retryAfter: 60 } })
  })
  it('administración: 403 sin rol, 201, 409, 400 y lista del más reciente al más antiguo', () => {
    const alta = (cabeceras: Record<string, string>, codigo: string) => responder('POST', '/admin/codigos-creadora', { cuerpo: { codigo, nombreCreadora: 'Luz' }, cabeceras })
    expect(alta(sesion('ana@ejemplo.com'), 'LUZ20').estado).toBe(403)
    const admin = sesion('admin@ejemplo.com')
    expect(alta(admin, 'luz20')).toMatchObject({ estado: 201, cuerpo: { codigo: 'LUZ20' } })
    expect(alta(admin, 'LUZ20').estado).toBe(409)
    expect(alta(admin, 'no vale').estado).toBe(400)
    const lista = responder('GET', '/admin/codigos-creadora', { cabeceras: admin }).cuerpo as { elementos: { codigo: string }[]; total: number }
    expect([lista.elementos[0].codigo, lista.total]).toEqual(['LUZ20', 3])
  })
})
