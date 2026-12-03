import { resolver, type components, type crearClienteApi } from '@/compartido/api'

export type Pedido = components['schemas']['PedidoDto']
export type SolicitudPedido = components['schemas']['CrearPedidoSolicitud']

export const crearPedido = (api: ReturnType<typeof crearClienteApi>, clave: string, body: SolicitudPedido) =>
  resolver(() => api.POST('/pedidos', { params: { header: { 'Idempotency-Key': clave } }, body }))
