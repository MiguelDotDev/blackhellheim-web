import { resolver, type crearClienteApi } from '@/compartido/api'
import type { FiltrosCatalogo } from '../modelo/tipos'

type Api = ReturnType<typeof crearClienteApi>

// `no-cache`: el API permite 60 s de caché HTTP y, sin red, una respuesta así pasaría por actual. Revalida con ETag.
export const listarPlayeras = (api: Api, query: FiltrosCatalogo) => resolver(() => api.GET('/catalogo/playeras', { params: { query }, cache: 'no-cache' }))
export const obtenerPlayera = (api: Api, slug: string) => resolver(() => api.GET('/catalogo/playeras/{slug}', { params: { path: { slug } }, cache: 'no-cache' }))
