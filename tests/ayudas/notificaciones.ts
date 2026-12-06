import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { vi } from 'vitest'
import { useSesion } from '@/entidades/sesion'

export const aviso = (n: number, extra: Record<string, unknown> = {}) => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
  tipo: 'Enviado',
  titulo: `Aviso ${n}`,
  texto: `Texto ${n}`,
  pedidoId: null as string | null,
  creadaUtc: '2026-01-01T03:30:00Z',
  leidaUtc: null as string | null,
  ...extra,
})
/** Servidor falso de la bandeja; `falla` fuerza un estado (0 = sin red) por «MÉTODO ruta». */
export const api = { lista: [] as ReturnType<typeof aviso>[], llamadas: [] as string[], caches: [] as string[], falla: {} as Record<string, number> }

export function preparar() {
  Object.assign(api, { lista: [], llamadas: [], caches: [], falla: {} })
  vi.stubGlobal('BroadcastChannel', undefined)
  vi.stubGlobal('fetch', async (r: Request) => {
    const u = new URL(r.url)
    if (u.pathname === '/auth/inicio-sesion') return Response.json({ tokenAcceso: 't', rol: 'Cliente' })
    if (!u.pathname.startsWith('/notificaciones')) return Response.json({}, { status: 503 })
    api.llamadas.push(`${r.method} ${u.pathname}${u.search}`)
    if (r.method === 'GET') api.caches.push(r.cache)
    const forzado = api.falla[`${r.method} ${u.pathname}`]
    if (forzado === 0) throw new TypeError('sin red')
    if (forzado) return Response.json({ detail: 'x' }, { status: forzado })
    if (r.method === 'GET') {
      const pagina = Number(u.searchParams.get('pagina') ?? 1)
      const tamano = Number(u.searchParams.get('tamano') ?? 20)
      return Response.json({ elementos: api.lista.slice((pagina - 1) * tamano, pagina * tamano), pagina, tamano, total: api.lista.length, noLeidas: api.lista.filter((a) => !a.leidaUtc).length })
    }
    const ahora = '2026-01-02T00:00:00Z'
    const id = u.pathname.split('/')[2]
    api.lista.forEach((a) => { if (!a.leidaUtc && (id === 'leer-todas' || (id && a.id === id))) a.leidaUtc = ahora })
    return new Response(null, { status: 204 })
  })
  setActivePinia(createPinia())
}
export const conSesion = () => useSesion().iniciarSesion({ correo: 'a@example.com', contrasena: 'secreta123' })
export const asentar = async () => {
  for (let i = 0; i < 4; i++) {
    await flushPromises()
    await new Promise((r) => setTimeout(r))
  }
}
