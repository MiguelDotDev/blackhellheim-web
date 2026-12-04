import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useSesion } from '@/entidades/sesion'
import EncabezadoSesion from './EncabezadoSesion.vue'

let rol: string
beforeEach(() => {
  vi.stubGlobal('BroadcastChannel', undefined)
  vi.stubGlobal('fetch', async (r: Request) => (r.url.endsWith('/auth/inicio-sesion') ? Response.json({ tokenAcceso: 't', rol }) : new Response(null, { status: 204 })))
  setActivePinia(createPinia())
})
afterEach(() => vi.unstubAllGlobals())

const enlaces = (w: ReturnType<typeof mount>) => w.findAllComponents(RouterLinkStub).filter((l) => l.props('to') === '/admin/creadoras')

it.each([['Administrador', 1], ['Cliente', 0]])('el rol %s ve %i enlace a «Creadoras» en la navegación principal', async (r, cuantos) => {
  rol = r
  const w = mount(EncabezadoSesion, { global: { stubs: { RouterLink: RouterLinkStub } } })
  expect(enlaces(w)).toHaveLength(0)
  await useSesion().iniciarSesion({ correo: 'a@b.c', contrasena: 'secreta123' })
  await flushPromises()
  expect(enlaces(w)).toHaveLength(cuantos)
  if (cuantos) expect(w.get('nav[aria-label="Principal"]').text()).toContain('Creadoras')
  await useSesion().cerrarSesion()
  await flushPromises()
  expect(enlaces(w)).toHaveLength(0)
})

it.each([['Administrador', true], ['Cliente', false]])('el rol %s ve los enlaces de pedidos y ventas: %s', async (r, ve) => {
  rol = r
  const w = mount(EncabezadoSesion, { global: { stubs: { RouterLink: RouterLinkStub } } })
  await useSesion().iniciarSesion({ correo: 'a@b.c', contrasena: 'secreta123' })
  await flushPromises()
  const destinos = w.findAllComponents(RouterLinkStub).map((l) => l.props('to'))
  for (const ruta of ['/admin/pedidos', '/admin/ventas']) expect(destinos.includes(ruta)).toBe(ve)
})
