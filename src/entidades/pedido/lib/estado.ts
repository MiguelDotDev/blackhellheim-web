import type { EstadoPedido } from '../modelo/tipos'

/** Tipado contra el contrato: un estado nuevo rompe `type-check` (plan HU-33, D1). */
export const ETIQUETAS_ESTADO: Record<EstadoPedido, string> = {
  PendientePago: 'Pendiente de pago',
  Pagado: 'Pagado',
  EnProduccion: 'En producción',
  Enviado: 'Enviado',
  Entregado: 'Entregado',
  Cancelado: 'Cancelado',
  Reembolsado: 'Reembolsado',
}

/** La API puede publicar un estado antes que la web: nunca se muestra el valor crudo. */
export const etiquetaEstado = (estado: string) =>
  Object.hasOwn(ETIQUETAS_ESTADO, estado) ? ETIQUETAS_ESTADO[estado as EstadoPedido] : 'Estado no reconocido'
