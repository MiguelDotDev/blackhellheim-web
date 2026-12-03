import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { playera } from '../../../../mock/catalogo'
import { reiniciarMock, responder } from '../../../../mock/respuestas'
import { crearClienteApi, type components } from '@/compartido/api'
import { useCarrito } from '@/entidades/carrito'
import PaginaCarrito from './PaginaCarrito.vue'

const slug = playera.slug
const a = { disenoSlug: slug, varianteId: playera.variantes[0].varianteId }
let fallar: (clave: string) => boolean = () => false

async function red(r: Request) {
  const ruta = new URL(r.url).pathname
  if (fallar(`${r.method} ${ruta}`)) throw new TypeError('sin red')
  const res = responder(r.method, ruta, { cuerpo: r.body ? await r.json() : undefined, cabeceras: { authorization: r.headers.get('authorization') ?? undefined } })
  return new Response(res.cuerpo ? JSON.stringify(res.cuerpo) : null, { status: res.estado, headers: { 'content-type': 'application/json' } })
}
const asentar = async () => {
  for (let i = 0; i < 5; i++) {
    await new Promise((r) => setTimeout(r, 5))
    await flushPromises()
  }
}
async function montar() {
  const w = mount(PaginaCarrito, { attachTo: document.body, global: { stubs: { RouterLink: RouterLinkStub } } })
  await asentar()
  return w
}
function conSesion() {
  const r = responder('POST', '/auth/registro', { cuerpo: { correo: 'ana@ejemplo.com', contrasena: 'secreta123' } })
  const token = (r.cuerpo as components['schemas']['SesionDto']).tokenAcceso
  return useCarrito().conectar(crearClienteApi(undefined, { obtenerToken: () => token, renovar: async () => false }))
}

beforeEach(() => {
  reiniciarMock()
  fallar = () => false
  vi.stubGlobal('indexedDB', new IDBFactory())
  vi.stubGlobal('BroadcastChannel', undefined)
  vi.stubGlobal('fetch', red)
  setActivePinia(createPinia())
})
afterEach(() => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('página del carrito sin sesión', () => {
  it('vacío: lo dice y enlaza al catálogo', async () => {
    const w = await montar()
    expect(w.text()).toContain('Tu carrito está vacío')
    expect(w.findAllComponents(RouterLinkStub).map((l) => l.props('to'))).toContain('/catalogo')
  })
  it('muestra datos y precio del catálogo marcado por confirmar, sin total', async () => {
    await useCarrito().agregar(a, 2)
    const w = await montar()
    const fila = w.get('li[data-linea]').text()
    expect(fila).toContain(playera.nombre)
    expect(fila).toContain('Aqua')
    expect(fila).toContain('$439.00')
    expect(fila).toContain('se confirma al iniciar sesión')
    expect(w.find('[data-total]').exists()).toBe(false)
    expect(w.findAllComponents(RouterLinkStub).map((l) => l.props('to'))).toContainEqual({ path: '/acceso', query: { destino: '/carrito' } })
  })
  it('sin conexión sigue usable y no inventa precios', async () => {
    await useCarrito().agregar(a)
    fallar = () => true
    const w = await montar()
    const fila = w.get('li[data-linea]').text()
    expect(fila).not.toContain('$')
    expect(fila).toContain('se confirma al iniciar sesión')
    await w.get('select').setValue('3')
    await asentar()
    expect(useCarrito().lineas[0].cantidad).toBe(3)
  })
  it('la cantidad tiene etiqueta y el cambio se anuncia', async () => {
    await useCarrito().agregar(a)
    const w = await montar()
    const select = w.get('select')
    expect(w.get(`label[for="${select.attributes('id')}"]`).text()).toContain(playera.nombre)
    expect(select.findAll('option')).toHaveLength(10)
    await select.setValue('4')
    await asentar()
    expect(w.get('[role="status"]').text()).toContain('Cantidad actualizada a 4')
  })
  it('quitar anuncia el cambio y no pierde el foco', async () => {
    await useCarrito().agregar(a)
    const w = await montar()
    const quitar = w.get('li[data-linea] button')
    expect(quitar.attributes('aria-label')).toContain(playera.nombre)
    await quitar.trigger('click')
    await asentar()
    expect(w.get('[role="status"]').text()).toContain('Quitaste')
    expect(document.activeElement).toBe(w.get('h1').element)
  })
  it('una variante que ya no existe se marca y no se borra sola', async () => {
    await useCarrito().agregar({ disenoSlug: slug, varianteId: 'ya-no-existe' })
    const w = await montar()
    expect(w.get('li[data-linea]').text()).toContain('Ya no está disponible')
    expect(useCarrito().cuantas).toBe(1)
  })
  it('sin almacenamiento avisa que no se conservará', async () => {
    vi.stubGlobal('indexedDB', undefined)
    await useCarrito().agregar(a)
    expect((await montar()).text()).toContain('no se conservará')
  })
  it('vaciar quita todo y lo anuncia', async () => {
    await useCarrito().agregar(a)
    const w = await montar()
    await w.get('[data-vaciar]').trigger('click')
    await asentar()
    expect(w.findAll('li[data-linea]')).toHaveLength(0)
    expect(w.get('[role="status"]').text()).toContain('Vaciaste')
  })
})

describe('página del carrito con sesión', () => {
  it('muestra subtotal y total del servidor', async () => {
    await conSesion()
    await useCarrito().agregar(a, 2)
    const w = await montar()
    expect(w.get('li[data-linea]').text()).toContain('$878.00')
    expect(w.get('[data-total]').text()).toContain('$878.00')
    expect(w.text()).not.toContain('se confirma al iniciar sesión')
  })
  it('un error al cambiar se anuncia como alerta y el control vuelve a su valor', async () => {
    await conSesion()
    await useCarrito().agregar(a)
    const w = await montar()
    fallar = (c) => c.startsWith('PUT')
    await w.get('select').setValue('5')
    await asentar()
    expect(w.get('[role="alert"]').text()).toContain('No hay conexión')
    expect(w.get('select').element.value).toBe('1')
  })
  it('informa las omitidas con su motivo', async () => {
    await useCarrito().agregar({ disenoSlug: 'retirada', varianteId: 'x' })
    await conSesion()
    const w = await montar()
    expect(w.get('[data-omitidas]').text()).toContain('retirada')
    expect(w.get('[data-omitidas]').text()).toContain('ya no está disponible')
  })
  it('con la fusión pendiente avisa, lista y permite reintentar', async () => {
    await useCarrito().agregar(a)
    fallar = (c) => c === 'POST /carrito/fusionar'
    await conSesion()
    const w = await montar()
    expect(w.get('[data-pendientes]').text()).toContain('se conserva')
    fallar = () => false
    await w.get('[data-reintentar-fusion]').trigger('click')
    await asentar()
    expect(w.find('[data-pendientes]').exists()).toBe(false)
    expect(w.findAll('li[data-linea]')).toHaveLength(1)
  })
  it('si no se puede leer el carrito no dice que está vacío y deja reintentar', async () => {
    fallar = (c) => c === 'GET /carrito'
    await conSesion()
    const w = await montar()
    expect(w.text()).not.toContain('Tu carrito está vacío')
    fallar = () => false
    await w.get('[data-reintentar]').trigger('click')
    await asentar()
    expect(w.text()).toContain('Tu carrito está vacío')
  })
})
