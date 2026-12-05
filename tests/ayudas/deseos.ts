import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { vi } from 'vitest'
import { useSesion } from '@/entidades/sesion'

export const deseo = (n: number) => ({ slug: `playera-${n}`, nombre: `Playera ${n}`, imagenUrl: null, precioDesdeMxn: 439 })
/** Servidor falso: guarda slugs; `falla` fuerza un estado (0 = sin red) en el método indicado. */
export const api = { lista: [] as ReturnType<typeof deseo>[], llamadas: [] as string[], caches: [] as string[], falla: {} as Record<string, number> }

export function preparar() {
  Object.assign(api, { lista: [], llamadas: [], caches: [], falla: {} })
  vi.stubGlobal('BroadcastChannel', undefined)
  vi.stubGlobal('fetch', async (r: Request) => {
    const u = new URL(r.url)
    if (u.pathname === '/auth/inicio-sesion') return Response.json({ tokenAcceso: 't', rol: 'Cliente' })
    if (!u.pathname.startsWith('/deseos')) return Response.json({}, { status: 503 })
    api.llamadas.push(`${r.method} ${u.pathname}${u.search}`)
    if (r.method === 'GET') api.caches.push(r.cache)
    const forzado = api.falla[r.method]
    if (forzado === 0) throw new TypeError('sin red')
    if (forzado) return Response.json({ detail: 'x' }, { status: forzado })
    if (r.method === 'GET') {
      const pagina = Number(u.searchParams.get('pagina') ?? 1)
      const tamano = Number(u.searchParams.get('tamano') ?? 12)
      return Response.json({ elementos: api.lista.slice((pagina - 1) * tamano, pagina * tamano), pagina, tamano, total: api.lista.length })
    }
    const slug = u.pathname.split('/')[2]!
    api.lista = api.lista.filter((d) => d.slug !== slug)
    if (r.method === 'PUT') api.lista.unshift({ ...deseo(0), slug })
    return new Response(null, { status: 204 })
  })
  setActivePinia(createPinia())
}
export const conSesion = () => useSesion().iniciarSesion({ correo: 'a@b.c', contrasena: 'secreta123' })
export const asentar = async () => {
  for (let i = 0; i < 4; i++) {
    await flushPromises()
    await new Promise((r) => setTimeout(r))
  }
}
