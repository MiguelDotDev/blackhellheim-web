import { resolver, type crearClienteApi } from '@/compartido/api'
import type { FiltrosCatalogo } from '../modelo/tipos'

type Api = ReturnType<typeof crearClienteApi>

export const listarPlayeras = (api: Api, query: FiltrosCatalogo) => resolver(() => api.GET('/catalogo/playeras', { params: { query } }))
export const obtenerPlayera = (api: Api, slug: string) => resolver(() => api.GET('/catalogo/playeras/{slug}', { params: { path: { slug } } }))
