import { resolver, type components, type crearClienteApi } from '@/compartido/api'
import type { ClaveLinea, Linea } from '../modelo/lineas'

export type Carrito = components['schemas']['CarritoDto']
export type LineaCarrito = components['schemas']['LineaCarritoDto']
export type LineaOmitida = components['schemas']['LineaOmitidaDto']

/** Carrito de la cuenta: precios y totales los calcula el servidor; solo se envían identificadores y cantidades. */
export function crearCarritoRemoto(api: ReturnType<typeof crearClienteApi>) {
  return {
    obtener: () => resolver(() => api.GET('/carrito')),
    fijar: ({ disenoSlug, varianteId }: ClaveLinea, cantidad: number) =>
      resolver(() => api.PUT('/carrito/lineas/{disenoSlug}/{varianteId}', { params: { path: { disenoSlug, varianteId } }, body: { cantidad } })),
    /** El 204 no trae carrito: queda sin líneas y sin total. */
    vaciar: () => resolver<undefined>(() => api.DELETE('/carrito')),
    fusionar: (lineas: Linea[]) =>
      resolver(() => api.POST('/carrito/fusionar', { body: { lineas: lineas.map(({ disenoSlug, varianteId, cantidad }) => ({ disenoSlug, varianteId, cantidad })) } })),
  }
}
