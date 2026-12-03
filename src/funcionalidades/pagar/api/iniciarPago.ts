import { resolver, type crearClienteApi } from '@/compartido/api'

export const iniciarPago = (api: ReturnType<typeof crearClienteApi>, id: string) =>
  resolver(() => api.POST('/pedidos/{id}/pago', { params: { path: { id } } }))
