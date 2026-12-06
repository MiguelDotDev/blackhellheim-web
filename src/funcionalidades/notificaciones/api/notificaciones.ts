import { crearClienteApi, resolver, type componentesNotificaciones } from '@/compartido/api'
import type { useSesion } from '@/entidades/sesion'

export type PaginaNotificaciones = componentesNotificaciones['schemas']['PaginaNotificacionesDto']
export type Notificacion = componentesNotificaciones['schemas']['NotificacionDto']
type Sesion = ReturnType<typeof useSesion>

const api = (s: Sesion) => crearClienteApi(undefined, { obtenerToken: () => s.token, renovar: s.renovar })

// `no-store`: la bandeja es personal y sin red no debe salir de ninguna caché.
export const listarNotificaciones = (s: Sesion, pagina: number, tamano: number) =>
  resolver<PaginaNotificaciones>(() => api(s).GET('/notificaciones', { params: { query: { pagina, tamano } }, cache: 'no-store' }))
export const leerNotificacion = (s: Sesion, id: string) =>
  resolver<undefined>(() => api(s).POST('/notificaciones/{id}/leer', { params: { path: { id } } }))
export const leerTodasLasNotificaciones = (s: Sesion) => resolver<undefined>(() => api(s).POST('/notificaciones/leer-todas'))
