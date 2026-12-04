import { resolver, type crearClienteApi } from '@/compartido/api'

export const validarCodigo = (api: ReturnType<typeof crearClienteApi>, codigo: string) =>
  resolver(() => api.POST('/codigos-creadora/validar', { body: { codigo } }))
