import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useSesion } from '@/entidades/sesion'
import BloqueResenas from './BloqueResenas.vue'

const ataque = '<img src=x onerror="window.pwn=1">'
const fecha = '2026-12-01T10:00:00Z'
const pagina = (n = 1, total = 1) => ({
  resumen: { promedio: total ? 3.7 : null, total, distribucion: [1, 2, 3, 4, 5].map((estrellas) => ({ estrellas, total: estrellas === 4 ? total : 0 })) },
  elementos: total ? [{ autora: `<b>autora ${n}</b>`, estrellas: 4, comentario: ataque, creadaUtc: fecha, actualizadaUtc: fecha }] : [],
  pagina: n, tamano: 10, total,
})
const mia = { estrellas: 2, comentario: 'Regular', alias: 'Ana', oculta: false, creadaUtc: fecha, actualizadaUtc: fecha }
const problema = (status: number, cuerpo: object = {}) => Response.json(cuerpo, { status })
const vacio = () => new Response(null, { status: 204 })

let peticiones: Request[]
let publica: (n: number) => Response
let propia: () => Response
let guardar: () => Response
beforeEach(() => {
  peticiones = []
  publica = (n) => Response.json(pagina(n))
  propia = () => problema(404)
  guardar = vacio
  vi.stubGlobal('BroadcastChannel', undefined)
  vi.stubGlobal('fetch', async (r: Request) => {
    const url = new URL(r.url)
    if (url.pathname.includes('/auth/')) return url.pathname.endsWith('/yo') ? problema(500) : Response.json({ tokenAcceso: 't', expiraEnSegundos: 900, rol: 'Cliente' })
    peticiones.push(r.clone())
    if (!url.pathname.endsWith('/mia')) return publica(Number(url.searchParams.get('pagina')))
    return r.method === 'GET' ? propia() : r.method === 'PUT' ? guardar() : vacio()
  })
  setActivePinia(createPinia())
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

async function montar(conSesion = true) {
  if (conSesion) await useSesion().iniciarSesion({ correo: 'ana@example.com', contrasena: 'secreta123' })
  const nada = { template: '<p/>' }
  const enrutador = createRouter({ history: createMemoryHistory(), routes: [{ path: '/catalogo/:slug', component: nada }, { path: '/acceso', name: 'acceso', component: nada }] })
  await enrutador.push('/catalogo/negra')
  const w = mount(BloqueResenas, { attachTo: document.body, props: { slug: 'negra' }, global: { plugins: [enrutador] } })
  await flushPromises()
  return w
}
type W = Awaited<ReturnType<typeof montar>>
const enviar = async (w: W, estrellas = 5) => {
  await w.find(`input[type="radio"][value="${estrellas}"]`).setValue()
  await w.find('form').trigger('submit')
  await flushPromises()
}
const puts = () => peticiones.filter((r) => r.method === 'PUT')

describe('reseñas en la ficha', () => {
  it('muestra el promedio, total y distribución del backend', async () => {
    const w = await montar(false)
    const resumen = w.find('[data-resumen]').text()
    expect(resumen).toContain('3.7 de 5')
    expect(resumen).toContain('1 reseña')
    expect(w.findAll('[data-distribucion] li').map((l) => l.text())[0]).toBe('5 estrellas: 0')
    expect(peticiones.every((r) => r.cache === 'no-store')).toBe(true)
  })
  it('autora y comentario con HTML se muestran como texto', async () => {
    const w = await montar(false)
    const reseña = w.find('[data-resena]')
    expect(reseña.text()).toContain(ataque)
    expect(reseña.text()).toContain('<b>autora 1</b>')
    expect(reseña.find('img').exists()).toBe(false)
    expect(reseña.find('b').exists()).toBe(false)
  })
  it('sin reseñas muestra el estado vacío', async () => {
    publica = () => Response.json(pagina(1, 0))
    expect((await montar(false)).text()).toContain('Aún no hay reseñas')
  })
  it('pagina la lista', async () => {
    publica = (n) => Response.json(pagina(n, 25))
    const w = await montar(false)
    await w.find('[data-siguiente]').trigger('click')
    await flushPromises()
    expect(w.text()).toContain('Página 2 de 3')
    expect(w.text()).toContain('<b>autora 2</b>')
  })
  it('sin sesión enlaza al acceso para regresar a la ficha y no pide «mi reseña»', async () => {
    const w = await montar(false)
    expect(w.find('form').exists()).toBe(false)
    expect(w.find('[data-acceso]').attributes('href')).toBe('/acceso?destino=/catalogo/negra')
    expect(peticiones.some((r) => r.url.includes('/mia'))).toBe(false)
  })
  it('estrellas como radios con nombre accesible y contador del comentario', async () => {
    const w = await montar()
    const radios = w.findAll('fieldset input[type="radio"]')
    expect(radios).toHaveLength(5)
    expect(w.find('fieldset legend').text()).toContain('Calificación')
    expect(radios[0]!.element.closest('label')!.textContent).toContain('1 estrella')
    const area = w.find('textarea')
    expect(area.attributes('maxlength')).toBe('1000')
    await area.setValue('hola')
    expect(w.find(`#${area.attributes('aria-describedby')!.split(' ')[0]}`).text()).toBe('4 de 1000 caracteres')
  })
  it('sin estrellas no envía', async () => {
    const w = await montar()
    await w.find('form').trigger('submit')
    expect(puts()).toHaveLength(0)
    expect(w.text()).toContain('Elige de 1 a 5 estrellas')
  })
  it('envía una sola vez y muestra «Mi reseña»', async () => {
    const w = await montar()
    await w.find('textarea').setValue('Regular')
    propia = () => Response.json(mia)
    await w.find('input[value="2"]').setValue()
    void w.find('form').trigger('submit')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(puts()).toHaveLength(1)
    expect(await puts()[0]!.json()).toEqual({ estrellas: 2, comentario: 'Regular', alias: null })
    expect(w.find('[data-mia]').text()).toContain('Regular')
    expect(w.find('form').exists()).toBe(false)
  })
  it('403 compra_requerida: explica y quita el formulario', async () => {
    guardar = () => problema(403, { codigo: 'compra_requerida' })
    const w = await montar()
    await enviar(w)
    expect(w.text()).toContain('Solo puedes reseñar un diseño que hayas comprado y pagado.')
    expect(w.find('form').exists()).toBe(false)
  })
  it('429 indica la espera y deshabilita el envío ese tiempo', async () => {
    guardar = () => problema(429, { retryAfter: 60 })
    const w = await montar()
    vi.useFakeTimers()
    await w.find('input[value="5"]').setValue()
    await w.find('form').trigger('submit')
    await vi.advanceTimersByTimeAsync(0)
    await flushPromises()
    expect(w.text()).toContain('Espera 60 segundos')
    const boton = () => w.find('button[type="submit"]').element as HTMLButtonElement
    expect(boton().disabled).toBe(true)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(boton().disabled).toBe(false)
    vi.useRealTimers()
  })
  it('400 muestra cada error junto a su campo y conserva lo escrito', async () => {
    guardar = () => problema(400, { errores: { alias: ['El alias no puede llevar «@».'], comentario: ['Demasiado largo.'] } })
    const w = await montar()
    await w.find('textarea').setValue('texto')
    await enviar(w)
    const alias = w.find('input[name="alias"]')
    expect(alias.attributes('aria-invalid')).toBe('true')
    expect(w.find(`#${alias.attributes('aria-describedby')}`).text()).toContain('no puede llevar')
    expect(w.find('textarea').attributes('aria-invalid')).toBe('true')
    expect((w.find('textarea').element as HTMLTextAreaElement).value).toBe('texto')
  })
  it('404 al guardar avisa que ya no está disponible', async () => {
    guardar = () => problema(404)
    const w = await montar()
    await enviar(w)
    expect(w.find('[role="alert"]').text()).toContain('ya no está disponible')
  })
  it('mi reseña oculta se avisa y se puede editar', async () => {
    propia = () => Response.json({ ...mia, oculta: true, comentario: ataque })
    const w = await montar()
    expect(w.find('[data-mia]').text()).toContain('oculta')
    expect(w.find('[data-mia]').text()).toContain(ataque)
    expect(w.find('[data-mia] img').exists()).toBe(false)
    await w.find('[data-editar]').trigger('click')
    expect((w.find('input[name="alias"]').element as HTMLInputElement).value).toBe('Ana')
    expect((w.find('input[value="2"]').element as HTMLInputElement).checked).toBe(true)
  })
  it('el foco entra al formulario al editar, vuelve a «Editar» al cancelar y no se pierde al borrar', async () => {
    propia = () => Response.json(mia)
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const w = await montar()
    await w.find('[data-editar]').trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(w.find('input[value="2"]').element)
    await w.findAll('form button').find((b) => b.text() === 'Cancelar')!.trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(w.find('[data-editar]').element)
    await w.find('[data-borrar]').trigger('click')
    await flushPromises()
    expect(document.activeElement?.id).toBe('titulo-resenas')
  })
  it('en la última página «Siguiente» sigue enfocable y no pide más', async () => {
    publica = (n) => Response.json(pagina(n, 11))
    const w = await montar(false)
    const siguiente = w.find('[data-siguiente]')
    await siguiente.trigger('click')
    await flushPromises()
    expect(siguiente.attributes('aria-disabled')).toBe('true')
    expect(siguiente.attributes('disabled')).toBeUndefined()
    const antes = peticiones.length
    await siguiente.trigger('click')
    expect(peticiones).toHaveLength(antes)
  })
  it('borrar pide confirmación', async () => {
    propia = () => Response.json(mia)
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const w = await montar()
    await w.find('[data-borrar]').trigger('click')
    expect(peticiones.some((r) => r.method === 'DELETE')).toBe(false)
    confirmar.mockReturnValue(true)
    propia = () => problema(404)
    await w.find('[data-borrar]').trigger('click')
    await flushPromises()
    expect(w.find('[data-mia]').exists()).toBe(false)
    expect(w.find('form').exists()).toBe(true)
  })
  it('si no se puede consultar mi reseña, no ofrece un formulario que la pisaría', async () => {
    propia = () => problema(500)
    const w = await montar()
    expect(w.find('form').exists()).toBe(false)
    expect(w.find('[data-reintentar-mia]').exists()).toBe(true)
  })
  it('sin red deshabilita formulario y botones', async () => {
    const w = await montar()
    window.dispatchEvent(new Event('offline'))
    await flushPromises()
    expect((w.find('form fieldset[data-campos]').element as HTMLFieldSetElement).disabled).toBe(true)
    expect(w.text()).toContain('Sin conexión')
    window.dispatchEvent(new Event('online'))
    await flushPromises()
    expect((w.find('form fieldset[data-campos]').element as HTMLFieldSetElement).disabled).toBe(false)
    w.unmount()
  })
})
