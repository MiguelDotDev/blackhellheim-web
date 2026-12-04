import { resolver, type components, type crearClienteApi } from '@/compartido/api'

type Api = ReturnType<typeof crearClienteApi>
type Filtros = { pagina: number; tamano: number; estado?: components['schemas']['PedidoDto']['estado']; codigo?: string; soloCompras?: boolean }
// Datos de clientas: ninguna respuesta de administración pasa por la caché HTTP del navegador.
const cache = 'no-store' as const

export const listarPedidosAdmin = (api: Api, query: Filtros) =>
  resolver(() => api.GET('/admin/pedidos', { params: { query }, cache }))
export const obtenerPedidoAdmin = (api: Api, id: string) =>
  resolver(() => api.GET('/admin/pedidos/{id}', { params: { path: { id } }, cache }))
export const entregarPedido = (api: Api, id: string) =>
  resolver(() => api.POST('/admin/pedidos/{id}/entregar', { params: { path: { id } }, cache }))
export const obtenerVentas = (api: Api) => resolver(() => api.GET('/admin/ventas', { cache }))
