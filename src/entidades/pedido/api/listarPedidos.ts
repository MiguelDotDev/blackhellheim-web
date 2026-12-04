import { resolver, type crearClienteApi } from '@/compartido/api'

export const listarPedidos = (api: ReturnType<typeof crearClienteApi>, pagina: number, tamano: number) =>
  resolver(() => api.GET('/pedidos', { params: { query: { pagina, tamano } } }))
