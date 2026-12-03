const mxn = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' })

/** Solo presentación del importe que envía el backend; `null` = sin tipo de cambio. */
export const formatearPrecio = (precio: number | null) => (precio === null ? 'Precio no disponible' : mxn.format(precio))
