import type { AddressInfo } from 'node:net'
import { beforeEach, expect, it } from 'vitest'
import { sembrarPedidos } from '../../mock/compra.ts'
import { reiniciarMock, responder } from '../../mock/respuestas.ts'
import { iniciarServidor } from '../../mock/servidor.ts'

beforeEach(() => reiniciarMock())

function sesion(correo: string) {
  const r = responder('POST', '/auth/registro', { cuerpo: { correo, contrasena: 'secreta123' } })
  return { authorization: `Bearer ${(r.cuerpo as { tokenAcceso: string }).tokenAcceso}` }
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const pedir = (metodo: string, ruta: string, cabeceras: Record<string, string>, consulta = {}): any => responder(metodo, ruta, { cabeceras, consulta })

it('401 sin sesión y 403 a una clienta en las cuatro rutas', () => {
  const clienta = sesion('ana@ejemplo.com')
  for (const [m, r] of [['GET', '/admin/pedidos'], ['GET', '/admin/pedidos/x'], ['POST', '/admin/pedidos/x/entregar'], ['GET', '/admin/ventas']]) {
    expect(pedir(m, r, {}).estado).toBe(401)
    expect(pedir(m, r, clienta).estado).toBe(403)
  }
})

it('lista sin domicilio, filtra y coincide con las compras de cada código', () => {
  const admin = sesion('admin@ejemplo.com')
  sembrarPedidos('c1')
  const lista = pedir('GET', '/admin/pedidos', admin, { tamano: '50' }).cuerpo
  expect(lista.total).toBe(23)
  expect(JSON.stringify(lista)).not.toContain('domicilio')
  const fechas = lista.elementos.map((p: { creadoUtc: string }) => p.creadoUtc)
  expect(fechas).toEqual([...fechas].sort().reverse())
  const compras = pedir('GET', '/admin/pedidos', admin, { codigo: 'ana10', soloCompras: 'true' }).cuerpo.total
  const ana = pedir('GET', '/admin/ventas', admin).cuerpo.porCodigo.find((v: { codigo: string }) => v.codigo === 'ANA10')
  expect(ana.compras).toBe(compras)
  expect(pedir('GET', '/admin/pedidos', admin, { estado: 'Nada' }).estado).toBe(400)
})

it('entrega solo desde Enviado, una vez, con no-store; 404, 409 y fallos forzados', () => {
  const admin = sesion('admin@ejemplo.com')
  sembrarPedidos('c1')
  const [enviado] = pedir('GET', '/admin/pedidos', admin, { estado: 'Enviado' }).cuerpo.elementos
  expect(pedir('GET', `/admin/pedidos/${enviado.id}`, admin).cabeceras['cache-control']).toBe('no-store')
  const r = pedir('POST', `/admin/pedidos/${enviado.id}/entregar`, admin)
  expect([r.estado, r.cuerpo.estado, r.cabeceras['cache-control']]).toEqual([200, 'Entregado', 'no-store'])
  const otra = pedir('POST', `/admin/pedidos/${enviado.id}/entregar`, admin)
  expect([otra.estado, otra.cuerpo.codigo]).toEqual([409, 'transicion_invalida'])
  expect(pedir('GET', '/admin/pedidos/no-existe', admin).estado).toBe(404)
  for (const f of [404, 409, 429, 500, 503]) expect(pedir('GET', '/admin/ventas', { ...admin, 'x-mock-fallo': String(f) }).estado).toBe(f)
})

it('el servidor corta la conexión con x-mock-fallo: red', async () => {
  const servidor = await iniciarServidor(0)
  const { port } = servidor.address() as AddressInfo
  await expect(fetch(`http://127.0.0.1:${port}/admin/ventas`, { headers: { 'x-mock-fallo': 'red' } })).rejects.toThrow()
  servidor.close()
})
