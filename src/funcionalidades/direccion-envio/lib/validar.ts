import type { components } from '@/compartido/api'

type Contrato = components['schemas']['DomicilioSolicitud']
export type CampoDomicilio = keyof Contrato
export type Domicilio = Record<CampoDomicilio, string>
export type ErroresDomicilio = Partial<Record<CampoDomicilio, string>>

/** En el orden en que se piden. `max` es el del API. */
export const CAMPOS_DOMICILIO: { campo: CampoDomicilio; etiqueta: string; max: number; autocompletar: string; ayuda?: string }[] = [
  { campo: 'destinatario', etiqueta: 'Destinatario', max: 120, autocompletar: 'name' },
  { campo: 'telefono', etiqueta: 'Teléfono', max: 20, autocompletar: 'tel-national', ayuda: '10 dígitos.' },
  { campo: 'calle', etiqueta: 'Calle', max: 200, autocompletar: 'street-address', ayuda: 'Escribe calle, número y colonia.' },
  { campo: 'ciudad', etiqueta: 'Ciudad', max: 100, autocompletar: 'address-level2' },
  { campo: 'estado', etiqueta: 'Estado', max: 60, autocompletar: 'address-level1' },
  { campo: 'codigoPostal', etiqueta: 'Código postal', max: 5, autocompletar: 'postal-code', ayuda: 'Cinco dígitos.' },
]

export const domicilioVacio = (): Domicilio => ({ destinatario: '', telefono: '', calle: '', ciudad: '', estado: '', codigoPostal: '' })

export const normalizar = (d: Domicilio): Domicilio => {
  const limpio = Object.fromEntries(CAMPOS_DOMICILIO.map(({ campo }) => [campo, d[campo].trim()])) as Domicilio
  return { ...limpio, telefono: limpio.telefono.replace(/[\s()-]/g, '') }
}

/** Solo formato; el servidor manda. */
export function validarDomicilio(d: Domicilio): ErroresDomicilio {
  const n = normalizar(d)
  const errores: ErroresDomicilio = {}
  for (const { campo, etiqueta } of CAMPOS_DOMICILIO) if (!n[campo]) errores[campo] = `Escribe: ${etiqueta.toLowerCase()}.`
  if (n.telefono && !/^\d{10}$/.test(n.telefono)) errores.telefono = 'El teléfono debe tener 10 dígitos.'
  if (n.codigoPostal && !/^\d{5}$/.test(n.codigoPostal)) errores.codigoPostal = 'El código postal debe tener cinco dígitos.'
  return errores
}

/** El API nombra los campos `domicilio.<campo>`. */
export function erroresDeServidor(errores: Record<string, string[]> = {}): ErroresDomicilio {
  const salida: ErroresDomicilio = {}
  for (const { campo } of CAMPOS_DOMICILIO) {
    const mensaje = Object.entries(errores).find(([k]) => k.toLowerCase() === `domicilio.${campo}`.toLowerCase())?.[1][0]
    if (mensaje) salida[campo] = mensaje
  }
  return salida
}
