import { crearClienteApi, resolver, type componentesDeseos, type Resultado } from '@/compartido/api'
import type { useSesion } from '@/entidades/sesion'

export type PaginaDeseos = componentesDeseos['schemas']['PaginaDeseosDto']
type Sesion = ReturnType<typeof useSesion>

const api = (s: Sesion) => crearClienteApi(undefined, { obtenerToken: () => s.token, renovar: s.renovar })

// `no-store`: la lista es personal y sin red no debe salir de ninguna caché.
export const listarDeseos = (s: Sesion, pagina: number, tamano: number) => resolver<PaginaDeseos>(() => api(s).GET('/deseos', { params: { query: { pagina, tamano } }, cache: 'no-store' }))

export function cambiarDeseo(s: Sesion, disenoSlug: string, quiero: boolean) {
  const opciones = { params: { path: { disenoSlug } } }
  return resolver<undefined>(() => (quiero ? api(s).PUT('/deseos/{disenoSlug}', opciones) : api(s).DELETE('/deseos/{disenoSlug}', opciones)))
}

export function describirFalloDeseo(r: Extract<Resultado<unknown>, { ok: false }>) {
  if (r.estado === 409) return 'Tu lista de deseos ya tiene 100 playeras: quita alguna para agregar otra.'
  if (r.estado === 404) return 'Esta playera ya no está disponible.'
  if (r.estado === 401) return 'Tu sesión caducó: vuelve a iniciar sesión.'
  if (r.estado === 0) return 'Sin conexión: el cambio no se guardó.'
  return 'No pudimos guardar el cambio. Inténtalo de nuevo.'
}
