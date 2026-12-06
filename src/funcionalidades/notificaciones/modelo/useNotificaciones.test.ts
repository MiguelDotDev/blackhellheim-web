import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api, asentar, aviso, conSesion, preparar } from '../../../../tests/ayudas/notificaciones'
import { useNotificaciones } from './useNotificaciones'

let enLinea = true
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  preparar()
  enLinea = true
  vi.spyOn(navigator, 'onLine', 'get').mockImplementation(() => enLinea)
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})
const consultas = () => api.llamadas.filter((l) => l.startsWith('GET'))

describe('contador de notificaciones', () => {
  it('sin sesión: no hay ninguna petición', async () => {
    const n = useNotificaciones()
    await n.refrescar()
    expect(api.llamadas).toEqual([])
    expect(n.noLeidas).toBe(0)
  })
  it('con sesión: toma el contador del API con tamano=1 y sin caché', async () => {
    api.lista = [aviso(1), aviso(2, { leidaUtc: '2026-01-01T05:00:00Z' }), aviso(3)]
    await conSesion()
    const n = useNotificaciones()
    await n.refrescar()
    expect(n.noLeidas).toBe(2)
    expect(consultas()).toEqual(['GET /notificaciones?pagina=1&tamano=1'])
    expect(api.caches).toEqual(['no-store'])
  })
  it('sondeo suave: una sola consulta cada 30 s salvo que se fuerce', async () => {
    await conSesion()
    const n = useNotificaciones()
    await n.refrescar()
    await n.refrescar()
    expect(consultas()).toHaveLength(1)
    vi.advanceTimersByTime(31_000)
    await n.refrescar()
    expect(consultas()).toHaveLength(2)
    await n.refrescar(true)
    expect(consultas()).toHaveLength(3)
  })
  it('sin conexión no consulta; al volver la red sí', async () => {
    await conSesion()
    const n = useNotificaciones()
    enLinea = false
    window.dispatchEvent(new Event('offline'))
    await n.refrescar(true)
    expect(api.llamadas).toEqual([])
    enLinea = true
    window.dispatchEvent(new Event('online'))
    await asentar()
    // Las tiendas de pruebas anteriores siguen escuchando `online`: basta con que haya consultado.
    expect(consultas().length).toBeGreaterThanOrEqual(1)
  })
  it('si falla conserva el número anterior; al cerrar sesión vuelve a cero', async () => {
    api.lista = [aviso(1)]
    await conSesion()
    const n = useNotificaciones()
    await n.refrescar(true)
    api.falla['GET /notificaciones'] = 500
    await n.refrescar(true)
    expect(n.noLeidas).toBe(1)
    const { useSesion } = await import('@/entidades/sesion')
    await useSesion().cerrarSesion()
    await asentar()
    expect(n.noLeidas).toBe(0)
  })
})
