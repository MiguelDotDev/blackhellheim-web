import type { components } from '@/compartido/api'

export type SeguimientoEnvio = components['schemas']['SeguimientoEnvioDto']
export type Pedido = components['schemas']['PedidoDto']
export type EstadoPedido = Pedido['estado']
export type PedidoAdmin = components['schemas']['PedidoAdminDto']
