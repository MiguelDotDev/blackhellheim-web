import { beforeEach, describe, expect, it } from 'vitest'
import { reiniciarMock, responder } from '../../mock/respuestas.ts'

let authorization = ''
const pedir = (metodo: string, ruta: string, consulta?: Record<string, string>) => responder(metodo, ruta, { cabeceras: { authorization }, consulta })
type Pagina = { elementos: { id: string; leidaUtc: string | null }[]; total: number; noLeidas: number }
beforeEach(() => {
  reiniciarMock()
  const r = responder('POST', '/auth/registro', { cuerpo: { correo: 'ana@example.com', contrasena: 'secreta123' } })
  authorization = `Bearer ${(r.cuerpo as { tokenAcceso: string }).tokenAcceso}`
})

describe('mock de notificaciones', () => {
  it('sin sesión: 401 en las tres operaciones', () => {
    expect(responder('GET', '/notificaciones').estado).toBe(401)
    expect(responder('POST', '/notificaciones/leer-todas').estado).toBe(401)
    expect(responder('POST', '/notificaciones/00000000-0000-4000-8000-000000000001/leer').estado).toBe(401)
  })
  it('lista con paginación y contador de no leídas', () => {
    const p = pedir('GET', '/notificaciones').cuerpo as unknown as Pagina
    expect(p).toMatchObject({ pagina: 1, tamano: 20, total: 3, noLeidas: 3 })
    expect((pedir('GET', '/notificaciones', { tamano: '1' }).cuerpo as unknown as Pagina).elementos).toHaveLength(1)
    expect(pedir('GET', '/notificaciones', { tamano: '101' }).estado).toBe(400)
  })
  it('marcar una (idempotente, 204), 404 si no existe, y filtrar no leídas', () => {
    const id = (pedir('GET', '/notificaciones').cuerpo as unknown as Pagina).elementos[0]!.id
    for (let i = 0; i < 2; i++) expect(pedir('POST', `/notificaciones/${id}/leer`).estado).toBe(204)
    expect(pedir('POST', '/notificaciones/00000000-0000-4000-8000-0000000000ff/leer').estado).toBe(404)
    expect(pedir('GET', '/notificaciones').cuerpo).toMatchObject({ total: 3, noLeidas: 2 })
    expect(pedir('GET', '/notificaciones', { soloNoLeidas: 'true' }).cuerpo).toMatchObject({ total: 2 })
  })
  it('marcar todas deja el contador en cero', () => {
    expect(pedir('POST', '/notificaciones/leer-todas').estado).toBe(204)
    expect(pedir('GET', '/notificaciones').cuerpo).toMatchObject({ noLeidas: 0 })
  })
})
