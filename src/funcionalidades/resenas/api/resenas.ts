import { crearClienteApi, resolver, type componentesResenas, type Resultado } from '@/compartido/api'
import type { useSesion } from '@/entidades/sesion'

type Esquemas = componentesResenas['schemas']
export type PaginaResenas = Esquemas['PaginaResenasDto']
export type MiResena = Esquemas['MiResenaDto']
export type Solicitud = Esquemas['ResenaSolicitud']
export type Fallido = Extract<Resultado<unknown>, { ok: false }>
type Sesion = ReturnType<typeof useSesion>

export const TAMANO = 10
const api = (s: Sesion) => crearClienteApi(undefined, { obtenerToken: () => s.token, renovar: s.renovar })
const ruta = (slug: string) => ({ params: { path: { slug } } })

// `no-store`: sin red nada de esto debe salir de una caché.
export const listarResenas = (slug: string, pagina: number) =>
  resolver<PaginaResenas>(() => crearClienteApi().GET('/catalogo/playeras/{slug}/resenas', { params: { path: { slug }, query: { pagina, tamano: TAMANO } }, cache: 'no-store' }))
export const obtenerMiResena = (s: Sesion, slug: string) =>
  resolver<MiResena>(() => api(s).GET('/catalogo/playeras/{slug}/resenas/mia', { ...ruta(slug), cache: 'no-store' }))
export const guardarMiResena = (s: Sesion, slug: string, body: Solicitud) =>
  resolver<undefined>(() => api(s).PUT('/catalogo/playeras/{slug}/resenas/mia', { ...ruta(slug), body }))
export const borrarMiResena = (s: Sesion, slug: string) =>
  resolver<undefined>(() => api(s).DELETE('/catalogo/playeras/{slug}/resenas/mia', ruta(slug)))

export function describirFalloResena({ estado, espera }: Fallido) {
  if (estado === 429) return `Hiciste demasiados intentos. Espera ${espera ?? 60} segundos y vuelve a intentarlo.`
  if (estado === 404) return 'Esta playera ya no está disponible.'
  if (estado === 401) return 'Tu sesión caducó: vuelve a iniciar sesión.'
  if (estado === 400) return 'Revisa los campos indicados.'
  if (estado === 0) return 'No hubo respuesta del servidor. Revisa tu conexión y reintenta.'
  return 'El servidor no pudo completar la operación. Reintenta en unos momentos.'
}
