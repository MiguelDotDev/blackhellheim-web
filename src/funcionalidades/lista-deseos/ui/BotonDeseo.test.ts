import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useSesion } from '@/entidades/sesion'
import { api, asentar, conSesion, deseo, preparar } from '../../../../tests/ayudas/deseos'
import BotonDeseo from './BotonDeseo.vue'

const montados: { unmount: () => void }[] = []
let enLinea = true
beforeEach(() => {
  preparar()
  enLinea = true
  vi.spyOn(navigator, 'onLine', 'get').mockImplementation(() => enLinea)
})
afterEach(() => {
  montados.splice(0).forEach((w) => w.unmount())
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})
async function montar(props: { deshabilitado?: boolean } = {}) {
  const vacio = { template: '<p />' }
  const enrutador = createRouter({ history: createMemoryHistory(), routes: [{ path: '/catalogo', component: vacio }, { path: '/acceso', name: 'acceso', component: vacio }] })
  await enrutador.push('/catalogo?color=aqua')
  const w = mount(BotonDeseo, { props: { slug: 'playera-1', nombre: 'Playera 1', ...props }, global: { plugins: [enrutador] } })
  montados.push(w)
  await asentar()
  return { w, enrutador, boton: () => w.get('button') }
}
const cambios = () => api.llamadas.filter((l) => !l.startsWith('GET'))
async function pulsar(m: Awaited<ReturnType<typeof montar>>) {
  await m.boton().trigger('click')
  await asentar()
}

describe('corazón de lista de deseos', () => {
  it('sin sesión: no llama a la lista y lleva a acceso con destino', async () => {
    const m = await montar()
    expect(m.boton().attributes('aria-pressed')).toBe('false')
    await pulsar(m)
    expect(api.llamadas).toEqual([])
    expect(m.enrutador.currentRoute.value).toMatchObject({ name: 'acceso', query: { destino: '/catalogo?color=aqua' } })
  })
  it('nombre accesible y área táctil de 44 px', async () => {
    const m = await montar()
    expect(m.boton().attributes('aria-label')).toBe('Guardar Playera 1 en tu lista de deseos')
    expect(m.boton().classes()).toEqual(expect.arrayContaining(['min-h-11', 'min-w-11']))
    expect(m.boton().attributes('type')).toBe('button')
  })
  it('pinta marcado lo que ya está en la lista, sin usar caché HTTP', async () => {
    api.lista = [deseo(1)]
    await conSesion()
    const m = await montar()
    expect(m.boton().attributes('aria-pressed')).toBe('true')
    expect(api.llamadas).toEqual(['GET /deseos?pagina=1&tamano=50'])
    expect(api.caches).toEqual(['no-store'])
  })
  it('con más de 50 pide una segunda página, y no más', async () => {
    api.lista = Array.from({ length: 100 }, (_, i) => deseo(100 - i))
    await conSesion()
    const m = await montar()
    expect(api.llamadas).toEqual(['GET /deseos?pagina=1&tamano=50', 'GET /deseos?pagina=2&tamano=50'])
    expect(m.boton().attributes('aria-pressed')).toBe('true')
  })
  it('al iniciar sesión con el corazón ya a la vista carga una sola vez; al cerrarla se desmarca', async () => {
    api.lista = [deseo(1)]
    const m = await montar()
    await conSesion()
    await asentar()
    expect(api.llamadas).toHaveLength(1)
    expect(m.boton().attributes('aria-pressed')).toBe('true')
    await useSesion().cerrarSesion()
    await asentar()
    expect(m.boton().attributes('aria-pressed')).toBe('false')
  })
  it('agrega y quita; cambia al instante y doble clic hace una sola petición', async () => {
    await conSesion()
    const m = await montar()
    void m.boton().trigger('click')
    await m.boton().trigger('click')
    expect(m.boton().attributes('aria-pressed')).toBe('true')
    await asentar()
    expect(cambios()).toEqual(['PUT /deseos/playera-1'])
    await pulsar(m)
    expect(cambios().at(-1)).toBe('DELETE /deseos/playera-1')
    expect(m.boton().attributes('aria-pressed')).toBe('false')
  })
  it.each([
    [409, 'Tu lista de deseos ya tiene 100 playeras: quita alguna para agregar otra.'],
    [404, 'Esta playera ya no está disponible.'],
    [500, 'No pudimos guardar el cambio. Inténtalo de nuevo.'],
    [0, 'Sin conexión: el cambio no se guardó.'],
  ])('si agregar falla (%i) se revierte y lo avisa sin robar el foco', async (estado, mensaje) => {
    await conSesion()
    const m = await montar()
    api.falla.PUT = estado
    await pulsar(m)
    expect(m.boton().attributes('aria-pressed')).toBe('false')
    expect(m.w.get('[role="status"]').text()).toBe(mensaje)
  })
  it('si quitar falla vuelve a quedar marcado', async () => {
    api.lista = [deseo(1)]
    await conSesion()
    const m = await montar()
    api.falla.DELETE = 500
    await pulsar(m)
    expect(m.boton().attributes('aria-pressed')).toBe('true')
  })
  it('sin red se deshabilita y vuelve al recuperarla', async () => {
    await conSesion()
    const m = await montar()
    enLinea = false
    window.dispatchEvent(new Event('offline'))
    await asentar()
    expect(m.boton().attributes('disabled')).toBeDefined()
    expect(m.boton().attributes('aria-label')).toContain('necesita conexión')
    enLinea = true
    window.dispatchEvent(new Event('online'))
    await asentar()
    expect(m.boton().attributes('disabled')).toBeUndefined()
  })
  it('si la lista no carga se deshabilita (no se conoce el estado)', async () => {
    api.falla.GET = 0
    await conSesion()
    expect((await montar()).boton().attributes('disabled')).toBeDefined()
  })
  it('con datos guardados a la vista se deshabilita', async () => {
    expect((await montar({ deshabilitado: true })).boton().attributes('disabled')).toBeDefined()
  })
})
