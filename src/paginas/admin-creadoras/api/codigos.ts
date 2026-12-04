import { resolver, type components, type crearClienteApi } from '@/compartido/api'

type Api = ReturnType<typeof crearClienteApi>
export type CodigoCreadora = components['schemas']['CodigoCreadoraDto']
export const TAMANO = 10

export const listarCodigos = (api: Api, pagina: number) =>
  resolver(() => api.GET('/admin/codigos-creadora', { params: { query: { pagina, tamano: TAMANO } } }))
export const crearCodigo = (api: Api, body: components['schemas']['CrearCodigoCreadoraSolicitud']) =>
  resolver(() => api.POST('/admin/codigos-creadora', { body }))
