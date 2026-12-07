import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createMemoryHistory } from 'vue-router'
import { playera } from '../../../mock/catalogo'
import { reiniciarMock, responder } from '../../../mock/respuestas'
import { useCarrito } from '@/entidades/carrito'
import { useSesion } from '@/entidades/sesion'
import { conectarCarrito } from '../proveedores/carrito'
import App from '../App.vue'
import { crearEnrutador } from './index'

let pinia: ReturnType<typeof createPinia>
beforeEach(() => {
  reiniciarMock()
  vi.stubGlobal('indexedDB', new IDBFactory())
  vi.stubGlobal('BroadcastChannel', undefined)
  vi.stubGlobal('fetch', async (r: Request) => {
    const res = responder(r.method, new URL(r.url).pathname, { cuerpo: r.body ? await r.json() : undefined, cabeceras: { authorization: r.headers.get('authorization') ?? undefined } })
    return new Response(res.cuerpo ? JSON.stringify(res.cuerpo) : null, { status: res.estado, headers: { 'content-type': 'application/json' } })
  })
  pinia = createPinia()
  setActivePinia(pinia)
})
afterEach(() => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

const asentar = async () => {
  for (let i = 0; i < 8; i++) {
    await new Promise((r) => setTimeout(r, 5))
    await flushPromises()
  }
}

it('al navegar desde otra página a una ruta protegida, el foco va al título de acceso', async () => {
  const enrutador = crearEnrutador(createMemoryHistory())
  await enrutador.push('/catalogo')
  const w = mount(App, { attachTo: document.body, global: { plugins: [pinia, enrutador] } })
  await asentar()
  expect(document.activeElement).toBe(document.body)
  await enrutador.push('/checkout')
  await asentar()
  expect(document.activeElement).toBe(w.get('main h1').element)
  expect(w.get('[data-anuncio-pagina]').text()).toBe('Página: Acceso')
})

it.each(['Iniciar sesión', 'Registrarse'])('visitante en /checkout → acceso (%s) → regresa con el carrito intacto', async (via) => {
  const credenciales = { correo: 'ana@ejemplo.com', contrasena: 'secreta123' }
  if (via === 'Iniciar sesión') responder('POST', '/auth/registro', { cuerpo: credenciales })
  conectarCarrito()
  await useCarrito().agregar({ disenoSlug: playera.slug, varianteId: playera.variantes[0].varianteId }, 3)
  const enrutador = crearEnrutador(createMemoryHistory())
  await enrutador.push('/checkout')
  expect(enrutador.currentRoute.value.fullPath).toBe('/acceso?destino=/checkout')
  const w = mount(App, { attachTo: document.body, global: { plugins: [pinia, enrutador] } })
  await asentar()
  expect(document.activeElement).toBe(w.get('main h1').element)
  expect(document.activeElement?.textContent?.trim()).toBe('Acceso')
  expect(w.get('[data-anuncio-pagina]').text()).toBe('Página: Acceso')
  // El buscador del encabezado también es un <form>: se excluye (role=search).
  const formulario = w.findAll('form:not([role="search"])')[via === 'Iniciar sesión' ? 0 : 1]
  await formulario.get('input[type="email"]').setValue(credenciales.correo)
  await formulario.get('input[type="password"]').setValue(credenciales.contrasena)
  await formulario.trigger('submit')
  await asentar()
  expect(enrutador.currentRoute.value.path).toBe('/checkout')
  expect(useCarrito().servidor?.lineas.map((l) => l.cantidad)).toEqual([3])
  expect(w.text()).toContain(playera.nombre)
  expect(document.activeElement).toBe(w.get('main h1').element)
  expect(document.activeElement?.textContent?.trim()).toBe('Checkout')
  expect(w.get('[data-anuncio-pagina]').attributes('aria-live')).toBe('polite')
  expect(w.get('[data-anuncio-pagina]').text()).toBe('Página: Checkout')
})

it.each([['/pago/resultado', 'Resultado del pago'], ['/pago/cancelado', 'Saliste de la página de pago']])('%s es pública y explica la falta de pedido', async (ruta, titulo) => {
  const enrutador = crearEnrutador(createMemoryHistory())
  await enrutador.push(ruta)
  const w = mount(App, { attachTo: document.body, global: { plugins: [pinia, enrutador] } })
  await asentar()
  expect(enrutador.currentRoute.value.path).toBe(ruta)
  expect(w.get('main h1').text()).toBe(titulo)
})

it('«Comprar ahora»: al llegar al checkout el foco queda en su título, no en `body`', async () => {
  responder('POST', '/auth/registro', { cuerpo: { correo: 'ana@ejemplo.com', contrasena: 'secreta123' } })
  conectarCarrito()
  await useSesion().iniciarSesion({ correo: 'ana@ejemplo.com', contrasena: 'secreta123' })
  const enrutador = crearEnrutador(createMemoryHistory())
  await enrutador.push(`/catalogo/${playera.slug}`)
  const w = mount(App, { attachTo: document.body, global: { plugins: [pinia, enrutador] } })
  await asentar()
  const v = playera.variantes[0]
  await w.get(`input[type="radio"][value="${v.color}"]`).setValue()
  await w.get(`input[type="radio"][value="${v.talla}"]`).setValue()
  const comprar = w.get('[data-comprar]')
  ;(comprar.element as HTMLElement).focus()
  await comprar.trigger('click')
  await asentar()
  expect(enrutador.currentRoute.value.path).toBe('/checkout')
  expect(document.activeElement).toBe(w.get('main h1').element)
  expect(document.activeElement?.textContent?.trim()).toBe('Checkout')
})
