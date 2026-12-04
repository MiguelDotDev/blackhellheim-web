import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { reiniciarMock, responder } from '../../../../mock/respuestas'
import { useSesion } from '@/entidades/sesion'
import PaginaCreadoras from './PaginaCreadoras.vue'

let altas: unknown[]
let forzar: ((r: Request) => Response | 'red' | undefined) | undefined

beforeEach(() => {
  reiniciarMock()
  altas = []
  forzar = undefined
  vi.stubGlobal('BroadcastChannel', undefined)
  vi.stubGlobal('fetch', async (r: Request) => {
    const url = new URL(r.url)
    const f = forzar?.(r)
    if (f === 'red') throw new TypeError('sin red')
    if (f) return f
    const cuerpo = r.body ? await r.json() : undefined
    if (r.method === 'POST' && url.pathname === '/admin/codigos-creadora') altas.push(cuerpo)
    const res = responder(r.method, url.pathname, { cuerpo, cabeceras: { authorization: r.headers.get('authorization') ?? undefined }, consulta: Object.fromEntries(url.searchParams) })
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
const entrar = (correo = 'admin@ejemplo.com') => useSesion().registrar({ correo, contrasena: 'secreta123' })
async function montar() {
  await entrar()
  const enrutador = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/admin/creadoras', component: PaginaCreadoras }, { path: '/acceso', name: 'acceso', component: { template: '<p />' } }],
  })
  await enrutador.push('/admin/creadoras')
  const w = mount(RouterView, { attachTo: document.body, global: { plugins: [enrutador] } })
  await asentar()
  return w
}
type W = Awaited<ReturnType<typeof montar>>
async function crear(w: W, codigo: string, nombre: string) {
  await w.get('input[name="codigo"]').setValue(codigo)
  await w.get('input[name="nombreCreadora"]').setValue(nombre)
  await w.get('form').trigger('submit')
  await asentar()
}
const problema = (status: number, cuerpo: object = {}) => (r: Request) => (r.url.includes('/admin/codigos-creadora') ? Response.json(cuerpo, { status }) : undefined)
const filas = (w: W) => w.findAll('[data-codigo]').map((f) => f.text())

describe('panel de códigos de creadora', () => {
  it('lista, crea normalizado, anuncia el éxito y limpia el formulario; no ofrece editar', async () => {
    const w = await montar()
    expect(filas(w).join()).toContain('ANA10')
    for (const nombre of ['codigo', 'nombreCreadora']) expect((w.get(`input[name="${nombre}"]`).element as HTMLInputElement).labels).toHaveLength(1)
    await crear(w, ' luz20 ', '  Luz  ')
    expect(altas).toEqual([{ codigo: 'LUZ20', nombreCreadora: 'Luz' }])
    expect(w.get('[data-estado-alta]').attributes('role')).toBe('status')
    expect(w.get('[data-estado-alta]').text()).toBe('Código LUZ20 creado.')
    expect(filas(w)[0]).toContain('LUZ20')
    expect(filas(w)[0]).toContain('Luz')
    expect((w.get('input[name="codigo"]').element as HTMLInputElement).value).toBe('')
    expect(w.text()).not.toMatch(/editar|desactivar|eliminar/i)
  })
  it('campos inválidos: error por campo con foco y sin petición', async () => {
    const w = await montar()
    await crear(w, 'a-1', ' ')
    expect(altas).toHaveLength(0)
    const codigo = w.get('input[name="codigo"]')
    expect(codigo.attributes('aria-invalid')).toBe('true')
    expect(w.get(`#${codigo.attributes('aria-describedby')}`).text()).toContain('4 a 20')
    expect(w.text()).toContain('El nombre de la creadora es obligatorio.')
    expect(document.activeElement).toBe(codigo.element)
  })
  it('409: error junto al código, con alerta y foco, sin perder lo escrito', async () => {
    const w = await montar()
    await crear(w, 'ana10', 'Otra')
    const codigo = w.get('input[name="codigo"]')
    expect(w.get(`#${codigo.attributes('aria-describedby')}`).text()).toContain('Ese código ya existe.')
    expect(w.get('[data-fallo-alta]').attributes('role')).toBe('alert')
    expect(document.activeElement).toBe(codigo.element)
    expect((w.get('input[name="nombreCreadora"]').element as HTMLInputElement).value).toBe('Otra')
  })
  it.each([
    [400, { errores: { nombreCreadora: ['Nombre no admitido.'] } }, 'Nombre no admitido.'],
    [401, {}, 'Tu sesión terminó'],
    [403, {}, 'No tienes permiso'],
    [500, {}, 'No pudimos crear el código'],
  ])('alta con %i: aviso accesible', async (estado, cuerpo, texto) => {
    const w = await montar()
    forzar = problema(estado, cuerpo)
    await crear(w, 'LUZ20', 'Luz')
    expect(w.get('main').text()).toContain(texto)
    expect(w.find('[role="alert"]').exists()).toBe(true)
    expect(document.activeElement).not.toBe(document.body)
  })
  it.each([[400, 'No pudimos cargar'], [403, 'No tienes permiso'], [0, 'No hay conexión']])('lista con %i: aviso y reintento', async (estado, texto) => {
    forzar = (r) => (!r.url.includes('/admin/codigos-creadora') ? undefined : estado ? Response.json({}, { status: estado }) : 'red')
    const w = await montar()
    expect(w.get('[data-fallo-lista]').attributes('role')).toBe('alert')
    expect(w.get('[data-fallo-lista]').text()).toContain(texto)
    forzar = undefined
    await w.get('[data-reintentar]').trigger('click')
    await asentar()
    expect(filas(w).join()).toContain('ANA10')
  })
  it('lista con 401: avisa que la sesión terminó y ofrece iniciar sesión', async () => {
    forzar = problema(401, {})
    const w = await montar()
    expect(w.get('[data-fallo-lista]').text()).toContain('Tu sesión terminó')
    expect(w.get('[data-fallo-lista] a').attributes('href')).toBe('/acceso?destino=/admin/creadoras')
    expect(w.find('[data-reintentar]').exists()).toBe(false)
  })
  it('pagina de diez en diez', async () => {
    const w = await montar()
    for (let i = 10; i < 20; i++) await crear(w, `COD${i}`, 'X')
    expect(filas(w)).toHaveLength(10)
    await w.get('[data-siguiente]').trigger('click')
    await asentar()
    expect(filas(w)).toHaveLength(2)
    expect(w.text()).toContain('Página 2 de 2')
  })
})
