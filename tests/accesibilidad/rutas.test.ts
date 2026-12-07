// HU-41: axe sobre todas las rutas, con la app completa contra las respuestas del mock.
// jsdom no calcula estilos ni tamaños: el contraste lo cubre tests/marca/contraste.test.ts y los anchos se miden en navegador (docs/calidad/accesibilidad.md).
import { flushPromises, mount } from '@vue/test-utils'
import axe from 'axe-core'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory } from 'vue-router'
import App from '@/aplicacion/App.vue'
import { crearEnrutador } from '@/aplicacion/enrutador'
import { conectarCarrito } from '@/aplicacion/proveedores/carrito'
import { useSesion } from '@/entidades/sesion'
import { reiniciarMock, responder } from '../../mock/respuestas.ts'

const slug = 'playera-de-prueba-colorida'
let galleta = ''
beforeEach(() => {
  reiniciarMock()
  galleta = ''
  localStorage.clear()
  vi.stubGlobal('BroadcastChannel', undefined)
  vi.stubGlobal('fetch', async (r: Request) => {
    const u = new URL(r.url)
    const texto = await r.clone().text()
    const cabeceras: Record<string, string> = { cookie: galleta }
    r.headers.forEach((v, k) => (cabeceras[k] = v))
    const s = responder(r.method, u.pathname, { cuerpo: texto ? JSON.parse(texto) : undefined, cabeceras, consulta: Object.fromEntries(u.searchParams) })
    galleta = s.cabeceras?.['set-cookie']?.split(';')[0] ?? galleta
    return s.cuerpo === undefined ? new Response(null, { status: s.estado }) : Response.json(s.cuerpo, { status: s.estado })
  })
})
afterEach(() => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

const asentar = async () => {
  for (let i = 0; i < 6; i++) {
    await flushPromises()
    await new Promise((r) => setTimeout(r))
  }
}

/** Pedido y reseña de ejemplo, para que las pantallas pinten sus listas. */
function sembrar(correo: string) {
  const sesion = responder('POST', '/auth/registro', { cuerpo: { correo, contrasena: 'contrasena-larga' } as never })
  const cabeceras = { authorization: `Bearer ${(sesion.cuerpo as { tokenAcceso: string }).tokenAcceso}` }
  const pedidos = responder('GET', '/pedidos', { cabeceras }).cuerpo as { elementos: { id: string; estado: string }[] }
  responder('PUT', `/deseos/${slug}`, { cabeceras })
  const { variantes } = responder('GET', `/catalogo/playeras/${slug}`).cuerpo as { variantes: { varianteId: string }[] }
  responder('PUT', `/carrito/lineas/${slug}/${variantes[0]!.varianteId}`, { cabeceras, cuerpo: { cantidad: 1 } as never })
  responder('PUT', `/catalogo/playeras/${slug}/resenas/mia`, { cabeceras, cuerpo: { estrellas: 4, comentario: 'Bien' } as never })
  return pedidos.elementos.find((p) => p.estado === 'Enviado')?.id
}

async function revisar(ruta: string, correo?: string, interactuar?: () => Promise<void>) {
  const pinia = createPinia()
  setActivePinia(pinia)
  if (correo) await useSesion().iniciarSesion({ correo, contrasena: 'contrasena-larga' })
  conectarCarrito() // como en el arranque: sin él, el carrito del servidor no se lee
  await asentar()
  const enrutador = crearEnrutador(createMemoryHistory())
  await enrutador.push(ruta)
  document.documentElement.lang = 'es'
  document.title = 'BlackHellHeim'
  const w = mount(App, { attachTo: document.body, global: { plugins: [pinia, enrutador] } })
  await asentar()
  await interactuar?.()
  await asentar()
  // Sin esto, una redirección dejaría la prueba revisando otra pantalla.
  if (correo) expect(enrutador.currentRoute.value.path).toBe(ruta.split('?')[0])
  expect(document.querySelector('main h1')).not.toBeNull()
  const r = await axe.run(document.body, { rules: { 'color-contrast': { enabled: false } } })
  const violaciones = r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)
  // Un enlace que no forma parte de una frase necesita 44 px de alto (las tarjetas ya lo superan).
  const chicos = Array.from(document.querySelectorAll('main a'))
    .filter((a) => !Array.from(a.parentElement!.childNodes).some((n) => n.nodeType === 3 && n.textContent!.trim()))
    .filter((a) => !/min-h-11|h-full|flex-col/.test(a.className))
    .map((a) => a.textContent!.trim())
  w.unmount()
  return { violaciones, chicos }
}

const publicas = ['/', '/catalogo', `/catalogo/${slug}`, '/carrito', '/acceso', '/pago/resultado', '/pago/cancelado', '/sin-permiso', '/no-existe', '/pedidos']
const privadas = ['/carrito', '/checkout', '/pedidos', '/pedidos/ID', '/deseos', '/cuenta', `/catalogo/${slug}`, '/pago/resultado?pedido=ID', '/pago/cancelado?pedido=ID']
const admin = ['/admin/disenos', '/admin/disenos/nuevo', '/admin/creadoras', '/admin/pedidos', '/admin/pedidos/ID', '/admin/ventas', '/admin/resenas']

/** Ajustes de ancho y alto que jsdom no puede medir: se vigilan sus clases. */
describe('objetivos y anchos', () => {
  it('acceso: un formulario a la vez en una columna que puede encogerse (320 px)', async () => {
    const enrutador = crearEnrutador(createMemoryHistory())
    await enrutador.push('/acceso')
    const w = mount(App, { global: { plugins: [createPinia(), enrutador] } })
    expect(w.find('main .max-w-md').exists()).toBe(true)
    const visibles = () => w.findAll('[role=tabpanel]').filter((p) => (p.element as HTMLElement).style.display !== 'none')
    expect(visibles().map((p) => p.attributes('id'))).toEqual(['panel-acceso'])
    await w.get('#pestana-registro').trigger('click')
    expect(visibles().map((p) => p.attributes('id'))).toEqual(['panel-registro'])
    w.unmount()
  })
  it('formulario de diseño: archivo y casillas', async () => {
    sembrar('admin@prueba.mx')
    const pinia = createPinia()
    setActivePinia(pinia)
    await useSesion().iniciarSesion({ correo: 'admin@prueba.mx', contrasena: 'contrasena-larga' })
    const enrutador = crearEnrutador(createMemoryHistory())
    await enrutador.push('/admin/disenos/nuevo')
    const w = mount(App, { global: { plugins: [pinia, enrutador] } })
    await asentar()
    const archivo = w.get('input[type="file"]')
    expect(archivo.classes()).toEqual(expect.arrayContaining(['min-h-11', 'w-full']))
    expect(archivo.element.closest('fieldset')!.className).toContain('min-w-0')
    const casillas = w.findAll('input[type="checkbox"]')
    expect(casillas.length).toBeGreaterThan(0)
    expect(casillas.every((c) => c.element.parentElement!.className.includes('min-w-11'))).toBe(true)
    w.unmount()
  })
})

describe('axe y objetivos de enlace en todas las rutas', () => {
  it.each(publicas)('sin sesión %s', async (ruta) => {
    expect(await revisar(ruta)).toEqual({ violaciones: [], chicos: [] })
  })
  it.each(privadas)('con sesión %s', async (ruta) => {
    const id = sembrar('historial@prueba.mx')!
    expect(await revisar(ruta.replace('ID', id), 'historial@prueba.mx')).toEqual({ violaciones: [], chicos: [] })
  })
  it.each(admin)('administradora %s', async (ruta) => {
    const id = sembrar('historial@prueba.mx')!
    sembrar('compradora@prueba.mx')
    sembrar('admin@prueba.mx')
    expect(await revisar(ruta.replace('ID', id), 'admin@prueba.mx')).toEqual({ violaciones: [], chicos: [] })
  })
})

describe('axe en /catalogo: filtros, selector de variante y búsqueda', () => {
  const clic = async (selector: string) => {
    ;(document.querySelector(selector) as HTMLElement).click()
    await asentar()
  }
  it('filtros cerrados', async () => {
    expect(await revisar('/catalogo')).toEqual({ violaciones: [], chicos: [] })
  })
  it('filtros abiertos y con chips activos', async () => {
    const r = await revisar('/catalogo?color=aqua&precioMax=900', undefined, () => clic('button[aria-controls="panel-filtros"]'))
    expect(r).toEqual({ violaciones: [], chicos: [] })
  })
  it('con el selector de variante abierto', async () => {
    const abrir = async () => {
      await clic('[data-agregar-rapido]')
      // Se comprueba aquí, antes de que revisar() desmonte: el selector de verdad está abierto durante axe.
      expect(document.querySelector('[role="dialog"][aria-label="Elegir color y talla"]')).not.toBeNull()
    }
    const r = await revisar('/catalogo', undefined, abrir)
    expect(r).toEqual({ violaciones: [], chicos: [] })
  })
  it('con búsqueda activa (con resultados y sin resultados) y el buscador del encabezado abierto', async () => {
    expect(await revisar('/catalogo?texto=playera', undefined, () => clic('button[aria-controls="campo-busqueda"]'))).toEqual({ violaciones: [], chicos: [] })
    expect(await revisar('/catalogo?texto=zzz')).toEqual({ violaciones: [], chicos: [] })
  })
})
