import 'fake-indexeddb/auto'
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { expect, it, vi } from 'vitest'
import { useCarrito } from '@/entidades/carrito'
import IconoCarrito from './IconoCarrito.vue'

it('enlaza a /carrito con un contador de líneas accesible', async () => {
  vi.stubGlobal('BroadcastChannel', undefined)
  setActivePinia(createPinia())
  const w = mount(IconoCarrito, { global: { stubs: { RouterLink: RouterLinkStub } } })
  const enlace = () => w.getComponent(RouterLinkStub)
  expect(enlace().props('to')).toBe('/carrito')
  expect(enlace().attributes('aria-label')).toBe('Carrito, vacío')
  await useCarrito().agregar({ disenoSlug: 'uno', varianteId: 'v' }, 3)
  await flushPromises()
  expect(enlace().attributes('aria-label')).toBe('Carrito, 1 playera distinta')
  expect(w.text()).toContain('1')
  await useCarrito().agregar({ disenoSlug: 'dos', varianteId: 'v' })
  expect(enlace().attributes('aria-label')).toBe('Carrito, 2 playeras distintas')
})
