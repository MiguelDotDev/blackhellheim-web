import { resolver, type crearClienteApi } from '@/compartido/api'

export const obtenerPedido = (api: ReturnType<typeof crearClienteApi>, id: string) =>
  resolver(() => api.GET('/pedidos/{id}', { params: { path: { id } } }))
