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
  it('vacío: no ofrece finalizar compra', async () => {
    const w = await montar()
    expect(w.find('[data-finalizar]').exists()).toBe(false)
  })
  it('con artículos: «Finalizar compra» enlaza a /checkout (el guardia pide sesión)', async () => {
    await useCarrito().agregar(a, 1)
    const w = await montar()
    const enlace = w.findComponent<typeof RouterLinkStub>('[data-finalizar]')
    expect(enlace.text()).toBe('Finalizar compra')
    expect(enlace.props('to')).toBe('/checkout')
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
    expect(w.get('[data-omitidas]').text()).toContain('Playera sin nombre disponible')
    expect(w.get('[data-omitidas]').text()).not.toContain('retirada')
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

describe('reintentar', () => {
  const botones = [
    ['la fusión', 'POST /carrito/fusionar', '[data-reintentar-fusion]', 'Se unió tu carrito a tu cuenta'],
    ['la carga', 'GET /carrito', '[data-reintentar]', 'Se cargó tu carrito'],
  ] as const
  async function conFallo(peticion: string, selector: string) {
    await useCarrito().agregar(a)
    // Para el fallo de carga no debe haber nada que fusionar.
    if (peticion.startsWith('GET')) await useCarrito().vaciar()
    fallar = (c) => c === peticion
    await conSesion()
    const w = await montar()
    const boton = w.get<HTMLButtonElement>(selector)
    boton.element.focus()
    return { w, boton }
  }
  it.each(botones)('F1: si %s sale bien lo anuncia y lleva el foco al título', async (_, peticion, selector, anuncio) => {
    const { w, boton } = await conFallo(peticion, selector)
    fallar = () => false
    await boton.trigger('click')
    await asentar()
    expect(w.get('[role="status"]').text()).toContain(anuncio)
    expect(document.activeElement).toBe(w.get('h1').element)
  })
  it.each(botones)('F2: si %s vuelve a fallar lo anuncia con el motivo y conserva el foco', async (_, peticion, selector) => {
    const { w, boton } = await conFallo(peticion, selector)
    const aviso = () => w.find('[data-fallo]')
    expect(aviso().exists()).toBe(false)
    await boton.trigger('click')
    await asentar()
    expect(aviso().attributes('role')).toBe('alert')
    expect(aviso().text()).toContain('volvió a fallar')
    expect(aviso().text()).toContain('No hay conexión')
    expect(document.activeElement).toBe(boton.element)
    // Un segundo intento inserta una alerta nueva: se vuelve a anunciar.
    const anterior = aviso().element
    await boton.trigger('click')
    await asentar()
    expect(aviso().element).not.toBe(anterior)
  })
})

describe('F5: pendientes y omitidas se nombran sin slug', () => {
  const v = playera.variantes[0]
  const texto = `${playera.nombre}, ${v.color}, talla ${v.talla}`
  async function pendiente(linea: Parameters<ReturnType<typeof useCarrito>['agregar']>[0]) {
    await useCarrito().agregar(linea)
    fallar = (c) => c === 'POST /carrito/fusionar' || c.startsWith('GET /catalogo')
    await conSesion()
  }
  it('con las etiquetas guardadas, aun sin catálogo', async () => {
    await pendiente({ ...a, nombre: playera.nombre, color: v.color, talla: v.talla })
    const w = await montar()
    const seccion = w.get('[data-pendientes]')
    expect(seccion.text()).toContain(texto)
    expect(seccion.text()).not.toContain(slug)
    expect(seccion.get('li button').attributes('aria-label')).toBe(`Quitar de pendientes: ${texto}`)
  })
  it('sin etiquetas, las resuelve con el catálogo', async () => {
    await useCarrito().agregar(a)
    fallar = (c) => c === 'POST /carrito/fusionar'
    await conSesion()
    expect((await montar()).get('[data-pendientes]').text()).toContain(texto)
  })
  it('sin etiquetas ni catálogo, usa un texto genérico', async () => {
    await pendiente(a)
    const seccion = (await montar()).get('[data-pendientes]')
    expect(seccion.text()).toContain('Playera sin nombre disponible')
    expect(seccion.text()).not.toContain(slug)
  })
  it('las omitidas usan las etiquetas de la línea enviada', async () => {
    await useCarrito().agregar({ disenoSlug: 'retirada', varianteId: 'x', nombre: 'Cuervo', color: 'Negro', talla: 'M' })
    await conSesion()
    const seccion = (await montar()).get('[data-omitidas]')
    expect(seccion.text()).toContain('Cuervo, Negro, talla M:')
    expect(seccion.text()).not.toContain('retirada')
  })
})
