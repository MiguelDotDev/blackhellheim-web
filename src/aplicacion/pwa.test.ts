import type { Workbox } from 'workbox-window'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { actualizar, hayVersionNueva, registrarServiceWorker } from './pwa'

function falso() {
  const oyentes: Record<string, () => void> = {}
  const update = vi.fn(async () => {})
  const wb = {
    addEventListener: (tipo: string, f: () => void) => (oyentes[tipo] = f),
    register: vi.fn(async () => ({ update })),
    messageSkipWaiting: vi.fn(),
  }
  const recargar = vi.fn()
  registrarServiceWorker(wb as unknown as Workbox, recargar)
  return { wb, recargar, update, emitir: (t: string) => oyentes[t]?.() }
}
beforeEach(() => (hayVersionNueva.value = false))

describe('registro del service worker', () => {
  it('registra de inmediato, sin esperar a la carga ni a la sesión', () => {
    expect(falso().wb.register).toHaveBeenCalledWith({ immediate: true })
  })
  it('una versión en espera solo avisa: no la activa ni recarga', () => {
    const s = falso()
    s.emitir('waiting')
    expect(hayVersionNueva.value).toBe(true)
    expect(s.wb.messageSkipWaiting).not.toHaveBeenCalled()
    expect(s.recargar).not.toHaveBeenCalled()
  })
  it('al aceptar, activa la versión nueva y recarga cuando toma el control', () => {
    const s = falso()
    s.emitir('waiting')
    actualizar()
    expect(s.wb.messageSkipWaiting).toHaveBeenCalledOnce()
    expect(s.recargar).not.toHaveBeenCalled()
    s.emitir('controlling')
    expect(s.recargar).toHaveBeenCalledOnce()
  })
  it('si otra pestaña actualiza, esta no se recarga sola; recarga solo al aceptar', () => {
    const s = falso()
    s.emitir('controlling')
    expect(s.recargar).not.toHaveBeenCalled()
    expect(hayVersionNueva.value).toBe(true)
    actualizar()
    expect(s.recargar).toHaveBeenCalledOnce()
  })
  it('busca versión nueva al volver a la app', async () => {
    const s = falso()
    await Promise.resolve()
    document.dispatchEvent(new Event('visibilitychange'))
    expect(s.update).toHaveBeenCalled()
  })
  it('un registro fallido no rompe la app', async () => {
    const wb = { addEventListener: () => {}, register: async () => { throw new Error('bloqueado') } }
    expect(() => registrarServiceWorker(wb as unknown as Workbox)).not.toThrow()
    await new Promise((r) => setTimeout(r))
  })
})
