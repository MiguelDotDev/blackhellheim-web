import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, RouterView } from 'vue-router'
import { useSesion } from '@/entidades/sesion'
import { playera } from '../../../mock/catalogo'
import { reiniciarMock, responder } from '../../../mock/respuestas'
import { crearEnrutador } from './index'

let peticiones: Request[]
beforeEach(() => {
  reiniciarMock()
  peticiones = []
  vi.stubGlobal('BroadcastChannel', undefined)
  vi.stubGlobal('fetch', async (r: Request) => {
    const url = new URL(r.url)
    if (url.pathname.startsWith('/admin')) peticiones.push(r)
    const res = responder(r.method, url.pathname, { cuerpo: r.body ? await r.json() : undefined, cabeceras: { authorization: r.headers.get('authorization') ?? undefined }, consulta: Object.fromEntries(url.searchParams) })
    return new Response(res.cuerpo ? JSON.stringify(res.cuerpo) : null, { status: res.estado, headers: { 'content-type': 'application/json' } })
  })
  setActivePinia(createPinia())
})
afterEach(() => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

const asentar = async () => {
  for (let i = 0; i < 5; i++) {
    await new Promise((r) => setTimeout(r, 5))
    await flushPromises()
  }
}
function sembrar() {
  const r = responder('POST', '/auth/registro', { cuerpo: { correo: 'compradora@example.com', contrasena: 'secreta123' } as never })
  const authorization = `Bearer ${(r.cuerpo as { tokenAcceso: string }).tokenAcceso}`
  responder('PUT', `/catalogo/playeras/${playera.slug}/resenas/mia`, { cabeceras: { authorization }, cuerpo: { estrellas: 1, comentario: '<script>x</script>' } as never })
}
async function montar(correo = 'admin@example.com') {
  await useSesion().registrar({ correo, contrasena: 'secreta123' })
  const enrutador = crearEnrutador(createMemoryHistory())
  await enrutador.push('/admin/resenas')
  const w = mount(RouterView, { attachTo: document.body, global: { plugins: [enrutador] } })
  await asentar()
  return { w, enrutador }
}

describe('/admin/resenas', () => {
  it('exige rol Administrador', async () => {
    const { enrutador } = await montar('ana@example.com')
    expect(enrutador.currentRoute.value.name).toBe('sin-permiso')
    expect(peticiones).toHaveLength(0)
  })
  it('lista como texto, oculta, filtra y vuelve a mostrar', async () => {
    sembrar()
    const { w } = await montar()
    const fila = () => w.find('[data-resena]')
    expect(fila().text()).toContain('<script>x</script>')
    expect(fila().find('script').exists()).toBe(false)
    expect(fila().text()).toContain('Visible')
    await w.find('[data-moderar]').trigger('click')
    await asentar()
    expect(fila().text()).toContain('Oculta')
    await w.find('select').setValue('false')
    await asentar()
    expect(w.text()).toContain('No hay reseñas con este filtro')
    await w.find('select').setValue('true')
    await asentar()
    expect(new URL(peticiones.at(-1)!.url).searchParams.get('oculta')).toBe('true')
    await w.find('[data-moderar]').trigger('click')
    await asentar()
    expect(w.text()).toContain('No hay reseñas con este filtro')
  })
  it('sin red deshabilita los botones', async () => {
    sembrar()
    const { w } = await montar()
    window.dispatchEvent(new Event('offline'))
    await flushPromises()
    expect((w.find('[data-moderar]').element as HTMLButtonElement).disabled).toBe(true)
    window.dispatchEvent(new Event('online'))
    w.unmount()
  })
})
