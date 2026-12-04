import { beforeEach, describe, expect, it } from 'vitest'
import { sembrarPedidos } from '../../mock/compra.ts'
import { reiniciarMock, responder } from '../../mock/respuestas.ts'
import type { components } from '../../src/compartido/api/generado/esquema.d.ts'

type Esquemas = components['schemas']
const registrar = (correo: string) =>
  `Bearer ${(responder('POST', '/auth/registro', { cuerpo: { correo, contrasena: 'secreta123' } }).cuerpo as Esquemas['SesionDto']).tokenAcceso}`
let authorization = ''
const listar = (consulta: Record<string, string> = {}, cabeceras: Record<string, string> = {}) =>
  responder('GET', '/pedidos', { consulta, cabeceras: { authorization, ...cabeceras } })
const pagina = (consulta?: Record<string, string>) => listar(consulta).cuerpo as Esquemas['PaginaPedidosDto']

beforeEach(() => {
  reiniciarMock()
  authorization = registrar('historial@ejemplo.com')
})

describe('mock del historial', () => {
  it('varias páginas, del más reciente al más antiguo y con todos los estados', () => {
    const todas = ['1', '2', '3'].flatMap((n) => pagina({ pagina: n }).elementos)
    expect(todas).toHaveLength(23)
    expect(new Set(todas.map((p) => p.id)).size).toBe(23)
    expect(new Set(todas.map((p) => p.estado)).size).toBe(7)
    expect(todas.map((p) => p.creadoUtc)).toEqual(todas.map((p) => p.creadoUtc).toSorted().reverse())
    expect(pagina()).toMatchObject({ pagina: 1, tamano: 10, total: 23 })
    expect(todas[0]).toMatchObject({ lineas: 1, piezas: 1 })
  })
  it('fuera de rango: vacío con el total real', () => {
    expect(pagina({ pagina: '9' })).toEqual({ elementos: [], pagina: 9, tamano: 10, total: 23 })
  })
  it('cliente sin pedidos: vacío y no ve los ajenos', () => {
    authorization = registrar('ana@ejemplo.com')
    expect(pagina()).toMatchObject({ elementos: [], total: 0 })
  })
  it.each<Record<string, string>>([{ pagina: '0' }, { tamano: '0' }, { tamano: '51' }, { pagina: 'x' }])('parámetros inválidos %j: 400', (c) => {
    expect(listar(c).estado).toBe(400)
  })
  it('401 y x-mock-fallo', () => {
    expect(responder('GET', '/pedidos').estado).toBe(401)
    expect(listar({}, { 'x-mock-token': 'caducado' }).estado).toBe(401)
    for (const n of [502, 503, 504]) expect(listar({}, { 'x-mock-fallo': String(n) }).estado).toBe(n)
  })
  it('sembrar es repetible para otra cliente', () => {
    authorization = registrar('b@ejemplo.com')
    sembrarPedidos((responder('GET', '/auth/yo', { cabeceras: { authorization } }).cuerpo as Esquemas['PerfilDto']).id, 2)
    expect(pagina().total).toBe(2)
  })
})
