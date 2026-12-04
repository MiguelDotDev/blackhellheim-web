import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import AvisoConexion from './AvisoConexion.vue'

const red = (hay: boolean) => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(hay)
  window.dispatchEvent(new Event(hay ? 'online' : 'offline'))
  return nextTick()
}
afterEach(() => vi.restoreAllMocks())

describe('aviso de conexión', () => {
  it('con red, la región de estado existe pero está vacía', () => {
    const w = mount(AvisoConexion)
    expect(w.get('[role="status"]').text()).toBe('')
  })
  it('si arranca sin red, lo dice desde el principio', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    const w = mount(AvisoConexion)
    await nextTick()
    expect(w.get('[role="status"]').text()).toContain('Sin conexión')
  })
  it('aparece al perder la red y desaparece al volver, sin mover el foco', async () => {
    const boton = document.body.appendChild(document.createElement('button'))
    boton.focus()
    const w = mount(AvisoConexion, { attachTo: document.body })
    const region = w.get('[role="status"]').element
    await red(false)
    expect(region.textContent).toContain('Sin conexión')
    expect(document.activeElement).toBe(boton)
    await red(true)
    expect(region.textContent?.trim()).toBe('')
    expect(w.get('[role="status"]').element).toBe(region) // la misma región: así se anuncia
    w.unmount()
    boton.remove()
  })
  it('deja de escuchar al desmontarse', () => {
    const quitar = vi.spyOn(window, 'removeEventListener')
    mount(AvisoConexion).unmount()
    expect(quitar.mock.calls.map((c) => c[0])).toEqual(expect.arrayContaining(['online', 'offline']))
  })
})
