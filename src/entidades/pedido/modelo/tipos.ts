import type { components } from '@/compartido/api'
import type { components as conEnvios } from '@/compartido/api/generado/pedidos'

// El cliente tipado aún sale del documento publicado, que no trae `envios`; se añade desde el contrato de HU-32.
export type SeguimientoEnvio = conEnvios['schemas']['SeguimientoEnvioDto']
export type Pedido = components['schemas']['PedidoDto'] & { envios?: SeguimientoEnvio[] }
export type EstadoPedido = Pedido['estado']
export type PedidoAdmin = components['schemas']['PedidoAdminDto']
