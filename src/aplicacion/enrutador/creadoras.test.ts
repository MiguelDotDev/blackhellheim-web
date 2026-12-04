import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createMemoryHistory } from 'vue-router'
import { reiniciarMock, responder } from '../../../mock/respuestas'
import { useSesion } from '@/entidades/sesion'
import { crearEnrutador } from './index'

beforeEach(() => {
  reiniciarMock()
  vi.stubGlobal('BroadcastChannel', undefined)
  vi.stubGlobal('fetch', async (r: Request) => {
    const res = responder(r.method, new URL(r.url).pathname, { cuerpo: r.body ? await r.json() : undefined })
    return new Response(res.cuerpo ? JSON.stringify(res.cuerpo) : null, { status: res.estado, headers: { 'content-type': 'application/json' } })
  })
  setActivePinia(createPinia())
})
afterEach(() => vi.unstubAllGlobals())

it.each([
  [undefined, 'acceso'], ['ana@ejemplo.com', 'sin-permiso'], ['admin@ejemplo.com', 'admin-creadoras'],
])('/admin/creadoras con %s lleva a %s', async (correo, nombre) => {
  if (correo) await useSesion().registrar({ correo, contrasena: 'secreta123' })
  const enrutador = crearEnrutador(createMemoryHistory())
  await enrutador.push('/admin/creadoras')
  expect(enrutador.currentRoute.value.name).toBe(nombre)
  if (!correo) expect(enrutador.currentRoute.value.query.destino).toBe('/admin/creadoras')
})
