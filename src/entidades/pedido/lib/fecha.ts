/** Número corto para reconocer un pedido a simple vista: los primeros 8 caracteres de su id. */
export const numeroCorto = (id: string) => id.slice(0, 8).toUpperCase()

export { formatearFecha } from '@/compartido/lib'
