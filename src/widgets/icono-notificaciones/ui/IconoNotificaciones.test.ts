import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { api, asentar, aviso, conSesion, preparar } from '../../../../tests/ayudas/notificaciones'
import IconoNotificaciones from './IconoNotificaciones.vue'

const montados: { unmount: () => void }[] = []
beforeEach(() => {
  preparar()
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
})
afterEach(() => {
  montados.splice(0).forEach((w) => w.unmount())
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})
async function montar() {
  const vacio = { template: '<p />' }
  const enrutador = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: vacio }, { path: '/catalogo', component: vacio }, { path: '/notificaciones', name: 'notificaciones', component: vacio }] })
  await enrutador.push('/')
  const w = mount(IconoNotificaciones, { global: { plugins: [enrutador] } })
  montados.push(w)
  await asentar()
  return { w, enrutador }
}

describe('icono de notificaciones', () => {
  it('sin sesión no se muestra ni consulta', async () => {
    const { w } = await montar()
    expect(w.find('a').exists()).toBe(false)
    expect(api.llamadas).toEqual([])
  })
  it('con sesión: enlace a la bandeja con nombre que incluye el número', async () => {
    api.lista = [aviso(1), aviso(2)]
    await conSesion()
    const { w } = await montar()
    const a = w.get('a')
    expect(a.attributes('href')).toBe('/notificaciones')
    expect(a.attributes('aria-label')).toBe('Notificaciones 2 sin leer')
    expect(a.classes()).toContain('min-h-11')
  })
  it('sin avisos nuevos y con uno solo, el nombre concuerda', async () => {
    await conSesion()
    const { w } = await montar()
    expect(w.get('a').attributes('aria-label')).toBe('Notificaciones, sin avisos nuevos')
    api.lista = [aviso(1)]
    document.dispatchEvent(new Event('visibilitychange'))
    // El tope de 30 s impide la consulta inmediata: el nombre se mantiene.
    await asentar()
    expect(w.get('a').attributes('aria-label')).toBe('Notificaciones, sin avisos nuevos')
  })
  it('al navegar consulta (con tope) y al volver a enfocar la pestaña también', async () => {
    api.lista = [aviso(1)]
    await conSesion()
    const { w, enrutador } = await montar()
    expect(api.llamadas).toHaveLength(1)
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.advanceTimersByTime(31_000)
    await enrutador.push('/catalogo')
    await asentar()
    expect(api.llamadas).toHaveLength(2)
    vi.advanceTimersByTime(31_000)
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
    document.dispatchEvent(new Event('visibilitychange'))
    await asentar()
    expect(api.llamadas).toHaveLength(3)
    vi.useRealTimers()
    expect(w.get('a').attributes('aria-label')).toBe('Notificaciones 1 sin leer')
  })
})
