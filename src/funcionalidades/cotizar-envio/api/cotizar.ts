import { resolver, type components, type crearClienteApi } from '@/compartido/api'

export type MetodoEnvio = components['schemas']['MetodoEnvioDto']
type Solicitud = components['schemas']['CotizarEnvioSolicitud']

export const cotizarEnvio = (api: ReturnType<typeof crearClienteApi>, body: Solicitud) => resolver(() => api.POST('/envios/cotizar', { body }))
