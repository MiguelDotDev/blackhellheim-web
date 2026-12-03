import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createMemoryHistory, RouterView } from 'vue-router'
import { playera } from '../../../mock/catalogo'
import { reiniciarMock, responder } from '../../../mock/respuestas'
import { useCarrito } from '@/entidades/carrito'
import { conectarCarrito } from '../proveedores/carrito'
import { crearEnrutador } from './index'

beforeEach(() => {
  reiniciarMock()
  vi.stubGlobal('indexedDB', new IDBFactory())
  vi.stubGlobal('BroadcastChannel', undefined)
  vi.stubGlobal('fetch', async (r: Request) => {
    const res = responder(r.method, new URL(r.url).pathname, { cuerpo: r.body ? await r.json() : undefined, cabeceras: { authorization: r.headers.get('authorization') ?? undefined } })
    return new Response(res.cuerpo ? JSON.stringify(res.cuerpo) : null, { status: res.estado, headers: { 'content-type': 'application/json' } })
  })
  setActivePinia(createPinia())
})
afterEach(() => vi.unstubAllGlobals())

const asentar = async () => {
  for (let i = 0; i < 8; i++) {
    await new Promise((r) => setTimeout(r, 5))
    await flushPromises()
  }
}

it.each(['Iniciar sesión', 'Registrarse'])('visitante en /checkout → acceso (%s) → regresa con el carrito intacto', async (via) => {
  const credenciales = { correo: 'ana@ejemplo.com', contrasena: 'secreta123' }
  if (via === 'Iniciar sesión') responder('POST', '/auth/registro', { cuerpo: credenciales })
  conectarCarrito()
  await useCarrito().agregar({ disenoSlug: playera.slug, varianteId: playera.variantes[0].varianteId }, 3)
  const enrutador = crearEnrutador(createMemoryHistory())
  await enrutador.push('/checkout')
  expect(enrutador.currentRoute.value.fullPath).toBe('/acceso?destino=/checkout')
  const w = mount(RouterView, { global: { plugins: [enrutador] } })
  const formulario = w.findAll('form')[via === 'Iniciar sesión' ? 0 : 1]
  await formulario.get('input[type="email"]').setValue(credenciales.correo)
  await formulario.get('input[type="password"]').setValue(credenciales.contrasena)
  await formulario.trigger('submit')
  await asentar()
  expect(enrutador.currentRoute.value.path).toBe('/checkout')
  expect(useCarrito().servidor?.lineas.map((l) => l.cantidad)).toEqual([3])
  expect(w.text()).toContain(playera.nombre)
})
