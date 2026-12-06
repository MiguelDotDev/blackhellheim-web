import { resolver, type componentesResenas, type crearClienteApi } from '@/compartido/api'

type Api = ReturnType<typeof crearClienteApi>
export type PaginaResenasAdmin = componentesResenas['schemas']['PaginaResenasAdminDto']
export const TAMANO = 20

export const listarResenasAdmin = (api: Api, pagina: number, oculta?: boolean) =>
  resolver<PaginaResenasAdmin>(() => api.GET('/admin/resenas', { params: { query: { pagina, tamano: TAMANO, oculta } }, cache: 'no-store' }))
export const moderarResena = (api: Api, id: string, ocultar: boolean) => {
  const opciones = { params: { path: { id } } }
  return resolver<undefined>(() => (ocultar ? api.POST('/admin/resenas/{id}/ocultar', opciones) : api.POST('/admin/resenas/{id}/mostrar', opciones)))
}
