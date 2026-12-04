import type { components } from '@/compartido/api'

export type Pedido = components['schemas']['PedidoDto']
export type EstadoPedido = Pedido['estado']
