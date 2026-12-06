import { beforeEach, describe, expect, it } from 'vitest'
import { playera } from '../../mock/catalogo.ts'
import { reiniciarMock, responder } from '../../mock/respuestas.ts'

beforeEach(reiniciarMock)
const sesion = (correo: string) => {
  const r = responder('POST', '/auth/registro', { cuerpo: { correo, contrasena: 'secreta123' } as never })
  return { authorization: `Bearer ${(r.cuerpo as { tokenAcceso: string }).tokenAcceso}` }
}
const lista = `/catalogo/playeras/${playera.slug}/resenas`
const mia = `${lista}/mia`

describe('mock de reseñas', () => {
  it('exige sesión para «mía» y compra para escribir', () => {
    expect(responder('GET', mia).estado).toBe(401)
    expect(responder('PUT', mia, { cabeceras: sesion('sin-compra@example.com'), cuerpo: { estrellas: 5 } as never }).estado).toBe(403)
  })
  it('guarda, resume, valida, oculta y borra', () => {
    const c = sesion('compradora@example.com')
    expect(responder('PUT', mia, { cabeceras: c, cuerpo: { estrellas: 9, alias: 'a@b' } as never }).estado).toBe(400)
    expect(responder('PUT', mia, { cabeceras: c, cuerpo: { estrellas: 4, comentario: 'Bien' } as never }).estado).toBe(204)
    expect(responder('GET', lista).cuerpo).toMatchObject({ total: 1, resumen: { promedio: 4 }, elementos: [{ autora: 'Compradora verificada' }] })
    const admin = sesion('admin@example.com')
    expect(responder('GET', '/admin/resenas', { cabeceras: c }).estado).toBe(403)
    const { id } = (responder('GET', '/admin/resenas', { cabeceras: admin }).cuerpo as { elementos: { id: string }[] }).elementos[0]!
    expect(responder('POST', `/admin/resenas/${id}/ocultar`, { cabeceras: admin }).estado).toBe(204)
    expect(responder('GET', lista).cuerpo).toMatchObject({ total: 0, resumen: { promedio: null } })
    expect(responder('GET', mia, { cabeceras: c }).cuerpo).toMatchObject({ oculta: true })
    expect(responder('DELETE', mia, { cabeceras: c }).estado).toBe(204)
    expect(responder('GET', mia, { cabeceras: c }).estado).toBe(404)
  })
})
