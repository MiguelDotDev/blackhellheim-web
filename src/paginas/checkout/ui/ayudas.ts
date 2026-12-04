import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { createPinia, setActivePinia } from 'pinia'
import { vi } from 'vitest'
import { playera } from '../../../../mock/catalogo'
import { reiniciarMock, responder } from '../../../../mock/respuestas'
import { useCarrito } from '@/entidades/carrito'
import { useSesion } from '@/entidades/sesion'
import { crearClienteApi } from '@/compartido/api'
import PaginaCheckout from './PaginaCheckout.vue'

export const a = { disenoSlug: playera.slug, varianteId: playera.variantes[0].varianteId }
export const peticiones: { clave: string; ruta: string; cuerpo: unknown; idempotencia?: string }[] = []
/** Fallo forzado por petición: 'red' corta tras llegar al mock (respuesta perdida); un número usa `x-mock-fallo`. */
export const fallos: { de?: (clave: string) => 'red' | 502 | 503 | 504 | undefined } = {}

async function red(r: Request) {
  const ruta = new URL(r.url).pathname
  const clave = `${r.method} ${ruta}`
  const fallo = fallos.de?.(clave)
  const cuerpo = r.body ? await r.json() : undefined
  const idempotencia = r.headers.get('idempotency-key') ?? undefined
  peticiones.push({ clave, ruta, cuerpo, idempotencia })
  const res = responder(r.method, ruta, {
    cuerpo,
    cabeceras: { authorization: r.headers.get('authorization') ?? undefined, 'idempotency-key': idempotencia, 'x-mock-fallo': typeof fallo === 'number' ? String(fallo) : undefined },
  })
  if (fallo === 'red') throw new TypeError('sin red')
  return new Response(res.cuerpo ? JSON.stringify(res.cuerpo) : null, { status: res.estado, headers: { 'content-type': 'application/json' } })
}

export const asentar = async () => {
  for (let i = 0; i < 5; i++) {
    await new Promise((r) => setTimeout(r, 5))
    await flushPromises()
  }
}

export function preparar() {
  reiniciarMock()
  peticiones.length = 0
  fallos.de = undefined
  vi.stubGlobal('BroadcastChannel', undefined)
  vi.stubGlobal('fetch', red)
  setActivePinia(createPinia())
}

export async function conSesion(lineas = 1) {
  const sesion = useSesion()
  const credenciales = { correo: 'ana@ejemplo.com', contrasena: 'secreta123' }
  if (!(await sesion.registrar(credenciales)).ok) await sesion.iniciarSesion(credenciales)
  const carrito = useCarrito()
  await carrito.conectar(crearClienteApi(undefined, { obtenerToken: () => sesion.token, renovar: async () => false }))
  if (lineas) await carrito.agregar(a, lineas)
}

const vacio = { template: '<p>otra</p>' }
export async function montar() {
  const enrutador = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/checkout', name: 'checkout', component: PaginaCheckout },
      { path: '/carrito', name: 'carrito', component: vacio },
      { path: '/pedidos', name: 'pedidos', component: vacio },
      { path: '/catalogo', name: 'catalogo', component: vacio },
      { path: '/', component: vacio },
    ],
  })
  await enrutador.push('/checkout')
  const w = mount(RouterView, { attachTo: document.body, global: { plugins: [enrutador] } })
  await asentar()
  return { w, enrutador }
}

export const domicilio = { destinatario: 'Ana', telefono: '5512345678', calle: 'Uno 1, Centro', ciudad: 'Puebla', estado: 'Puebla', codigoPostal: '01000' }
export async function llenar(w: Awaited<ReturnType<typeof montar>>['w'], datos: Partial<typeof domicilio> = domicilio) {
  for (const [campo, valor] of Object.entries(datos)) await w.get(`input[name="${campo}"]`).setValue(valor)
  await w.get('form[data-domicilio]').trigger('submit')
  await asentar()
}
