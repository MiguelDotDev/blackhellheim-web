import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { asentar, conSesion, preparar } from '../../../../tests/ayudas/deseos'
import PaginaAdminResenas from './PaginaAdminResenas.vue'

let estado = 200
let pedidas = 0
beforeEach(async () => {
  preparar()
  estado = 200
  pedidas = 0
  vi.stubGlobal('fetch', async (r: Request) => {
    if (r.url.includes('/auth/')) return Response.json({ tokenAcceso: 't', rol: 'Administrador' })
    pedidas++
    const pagina = Number(new URL(r.url).searchParams.get('pagina'))
    const resena = { id: 'r1', disenoSlug: 'negra', disenoNombre: 'Negra', autora: 'Ana', estrellas: 4, comentario: null, oculta: false, creadaUtc: '2026-12-01T10:00:00Z', actualizadaUtc: '2026-12-01T10:00:00Z' }
    return Response.json({ elementos: [resena], pagina, tamano: 20, total: 21 }, { status: estado })
  })
  await conSesion()
})
afterEach(() => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

async function montar() {
  const nada = { template: '<p />' }
  const enrutador = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: nada }, { path: '/acceso', name: 'acceso', component: nada }, { path: '/catalogo/:slug', name: 'detalle-producto', component: nada }] })
  await enrutador.push('/')
  const w = mount(PaginaAdminResenas, { attachTo: document.body, global: { plugins: [enrutador] } })
  await asentar()
  return w
}

it('en la última página «Siguiente» sigue enfocable y no pide más', async () => {
  const w = await montar()
  const siguiente = w.get('[data-siguiente]')
  await siguiente.trigger('click')
  await asentar()
  expect(siguiente.attributes('aria-disabled')).toBe('true')
  expect(siguiente.attributes('disabled')).toBeUndefined()
  const antes = pedidas
  await siguiente.trigger('click')
  expect(pedidas).toBe(antes)
})

it('reintentar deja el foco en el título', async () => {
  estado = 500
  const w = await montar()
  estado = 200
  await w.findAll('button').find((b) => b.text() === 'Reintentar')!.trigger('click')
  expect(document.activeElement?.tagName).toBe('H1')
})
