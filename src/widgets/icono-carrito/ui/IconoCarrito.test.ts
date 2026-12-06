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
  // El texto visible, con su espacio, está contenido en el nombre accesible (WCAG 2.5.3).
  expect(w.element.textContent?.replace(/\s+/g, ' ').trim()).toBe('Carrito 1')
  // F7: el subrayado va solo en el texto; un hijo no puede quitarse el que pinta su enlace.
  expect(enlace().classes()).toContain('no-underline')
  const subrayado = w.get('.underline')
  expect(subrayado.text()).toBe('Carrito')
  await useCarrito().agregar({ disenoSlug: 'dos', varianteId: 'v' })
  expect(enlace().attributes('aria-label')).toBe('Carrito, 2 playeras distintas')
})
