import { beforeEach, describe, expect, it } from 'vitest'
import { playera } from '../../mock/catalogo.ts'
import { reiniciarMock, responder } from '../../mock/respuestas.ts'

let authorization = ''
const pedir = (metodo: string, ruta: string, consulta?: Record<string, string>) => responder(metodo, ruta, { cabeceras: { authorization }, consulta })
beforeEach(() => {
  reiniciarMock()
  const r = responder('POST', '/auth/registro', { cuerpo: { correo: 'ana@ejemplo.com', contrasena: 'secreta123' } })
  authorization = `Bearer ${(r.cuerpo as { tokenAcceso: string }).tokenAcceso}`
})

describe('mock de lista de deseos', () => {
  it('sin sesión: 401', () => {
    expect(responder('GET', '/deseos').estado).toBe(401)
    expect(responder('PUT', `/deseos/${playera.slug}`).estado).toBe(401)
  })
  it('agrega (idempotente), lista y quita (siempre 204)', () => {
    for (let i = 0; i < 2; i++) expect(pedir('PUT', `/deseos/${playera.slug}`).estado).toBe(204)
    expect(pedir('GET', '/deseos').cuerpo).toMatchObject({ pagina: 1, tamano: 12, total: 1, elementos: [{ slug: playera.slug, nombre: playera.nombre, precioDesdeMxn: 439 }] })
    for (let i = 0; i < 2; i++) expect(pedir('DELETE', `/deseos/${playera.slug}`).estado).toBe(204)
    expect(pedir('GET', '/deseos').cuerpo).toMatchObject({ total: 0, elementos: [] })
  })
  it('slug inexistente: 404; paginación fuera de rango: 400', () => {
    expect(pedir('PUT', '/deseos/no-existe')).toMatchObject({ estado: 404, cuerpo: { detail: 'No existe una playera con ese slug.' } })
    expect(pedir('GET', '/deseos', { tamano: '51' }).estado).toBe(400)
  })
})
