import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { api, asentar, conSesion, deseo, preparar } from '../../../../tests/ayudas/deseos'
import PaginaDeseos from './PaginaDeseos.vue'

const montados: { unmount: () => void }[] = []
beforeEach(preparar)
afterEach(() => {
  montados.splice(0).forEach((w) => w.unmount())
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})
async function montar(destino = '/deseos') {
  await conSesion()
  const vacio = { template: '<p />' }
  const enrutador = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/deseos', name: 'deseos', component: PaginaDeseos }, { path: '/catalogo', name: 'catalogo', component: vacio }, { path: '/catalogo/:slug', name: 'detalle-producto', component: vacio }],
  })
  await enrutador.push(destino)
  const w = mount(RouterView, { attachTo: document.body, global: { plugins: [enrutador] } })
  montados.push(w)
  await asentar()
  return { w, enrutador }
}

describe('página /deseos', () => {
  it('lista con nombre, precio y enlace a la ficha; pide de 12 en 12 sin caché', async () => {
    api.lista = [deseo(1)]
    const { w } = await montar()
    expect(w.get('li a').attributes('href')).toBe('/catalogo/playera-1')
    expect(w.get('li').text()).toContain('Playera 1')
    expect(w.get('li').text()).toContain('$439.00')
    expect(api.llamadas).toContain('GET /deseos?pagina=1&tamano=12')
    expect(api.caches.every((c) => c === 'no-store')).toBe(true)
  })
  it('vacía: lo dice y enlaza al catálogo', async () => {
    const { w } = await montar()
    expect(w.text()).toContain('Tu lista de deseos está vacía.')
    expect(w.get('main a').attributes('href')).toBe('/catalogo')
  })
  it('quitar: desaparece, llama DELETE y deja el foco en el título', async () => {
    api.lista = [deseo(1), deseo(2)]
    const { w } = await montar()
    const quitar = w.get('button[aria-label="Quitar Playera 1 de la lista de deseos"]')
    await quitar.trigger('click')
    expect(w.findAll('li')).toHaveLength(1)
    await asentar()
    expect(api.llamadas).toContain('DELETE /deseos/playera-1')
    expect(document.activeElement?.tagName).toBe('H1')
  })
  it('reintentar deja el foco en el título', async () => {
    api.falla.GET = 500
    const { w } = await montar()
    delete api.falla.GET
    await w.get('[data-reintentar]').trigger('click')
    expect(document.activeElement?.tagName).toBe('H1')
  })
  it('quitar falla: vuelve a la lista con aviso', async () => {
    api.lista = [deseo(1)]
    const { w } = await montar()
    api.falla.DELETE = 500
    await w.get('li button').trigger('click')
    await asentar()
    expect(w.findAll('li')).toHaveLength(1)
    expect(w.get('[role="alert"]').text()).toContain('No pudimos guardar el cambio')
  })
  it('pagina con enlaces y una página fuera de rango lleva a la última', async () => {
    api.lista = Array.from({ length: 13 }, (_, i) => deseo(i + 1))
    const { w, enrutador } = await montar()
    expect(w.get('a[rel="next"]').attributes('href')).toBe('/deseos?pagina=2')
    await enrutador.push('/deseos?pagina=9')
    await asentar()
    expect(enrutador.currentRoute.value.fullPath).toBe('/deseos?pagina=2')
    expect(w.findAll('li')).toHaveLength(1)
  })
  it('sin red: alerta que no promete copia y reintenta al volver', async () => {
    api.lista = [deseo(1)]
    api.falla.GET = 0
    const { w } = await montar()
    expect(w.get('[role="alert"]').text()).toContain('necesita conexión')
    expect(w.find('li').exists()).toBe(false)
    api.falla = {}
    window.dispatchEvent(new Event('online'))
    await asentar()
    expect(w.findAll('li')).toHaveLength(1)
  })
})
