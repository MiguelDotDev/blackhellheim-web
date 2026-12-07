import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import BuscadorGlobal from './BuscadorGlobal.vue'

async function montar(destino = '/carrito') {
  const vacio = { template: '<p />' }
  const enrutador = createRouter({ history: createMemoryHistory(), routes: [{ path: '/catalogo', name: 'catalogo', component: vacio }, { path: '/carrito', component: vacio }] })
  await enrutador.push(destino)
  const w = mount(BuscadorGlobal, { global: { plugins: [enrutador] }, attachTo: document.body })
  return { w, enrutador }
}
const enviar = async (w: Awaited<ReturnType<typeof montar>>['w'], texto: string) => {
  // En teléfono el campo está plegado: se abre con la lupa.
  const lupa = w.find('button[aria-controls="campo-busqueda"]')
  if (lupa.attributes('aria-expanded') === 'false') await lupa.trigger('click')
  await w.get('input[type="search"]').setValue(texto)
  await w.get('form').trigger('submit')
  await flushPromises()
}

describe('buscador global', () => {
  it('es un role=search con etiqueta, campo y botón de enviar', async () => {
    const { w } = await montar()
    expect(w.get('form').attributes('role')).toBe('search')
    expect(w.get('form').attributes('aria-label')).toBe('Buscar en el catálogo')
    expect(w.get('button[type="submit"]').attributes('aria-label')).toBe('Buscar')
    expect(w.get('input[type="search"]').attributes('maxlength')).toBe('100')
  })
  it('desde otra ruta lleva a /catalogo con el parámetro «texto», recortado y sin espacios dobles', async () => {
    const { w, enrutador } = await montar('/carrito')
    await enviar(w, '  playera   gótica ')
    expect(enrutador.currentRoute.value.path).toBe('/catalogo')
    expect(enrutador.currentRoute.value.query).toEqual({ texto: 'playera gótica' })
  })
  it('en /catalogo conserva los filtros activos, quita la página y no recarga', async () => {
    const { w, enrutador } = await montar('/catalogo?color=aqua&pagina=3&orden=nombre')
    await enviar(w, 'cruz')
    expect(enrutador.currentRoute.value.query).toEqual({ color: 'aqua', orden: 'nombre', texto: 'cruz' })
  })
  it('una búsqueda vacía lleva al catálogo sin término', async () => {
    const { w, enrutador } = await montar('/catalogo?texto=viejo&color=aqua')
    await enviar(w, '   ')
    expect(enrutador.currentRoute.value.path).toBe('/catalogo')
    expect(enrutador.currentRoute.value.query).toEqual({ color: 'aqua' })
    const otra = await montar('/carrito')
    await enviar(otra.w, '')
    expect(otra.enrutador.currentRoute.value.fullPath).toBe('/catalogo')
  })
  it('el campo refleja el término de la dirección', async () => {
    const { w } = await montar('/catalogo?texto=cruz')
    expect((w.get('input[type="search"]').element as HTMLInputElement).value).toBe('cruz')
  })
})
