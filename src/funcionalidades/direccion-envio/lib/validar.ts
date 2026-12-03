import type { components } from '@/compartido/api'

type Contrato = components['schemas']['DomicilioSolicitud']
export type CampoDomicilio = keyof Contrato
export type Domicilio = Record<CampoDomicilio, string>
export type ErroresDomicilio = Partial<Record<CampoDomicilio, string>>

/** En el orden en que se piden. `max` es el del API. */
export const CAMPOS_DOMICILIO: { campo: CampoDomicilio; etiqueta: string; falta: string; max: number; autocompletar: string; ayuda?: string }[] = [
  { campo: 'destinatario', etiqueta: 'Destinatario', falta: 'Escribe el nombre de quien recibe.', max: 120, autocompletar: 'name' },
  { campo: 'telefono', etiqueta: 'Teléfono', falta: 'Escribe un teléfono de contacto.', max: 20, autocompletar: 'tel-national', ayuda: '10 dígitos.' },
  { campo: 'calle', etiqueta: 'Calle', falta: 'Escribe la calle, el número y la colonia.', max: 200, autocompletar: 'street-address', ayuda: 'Escribe calle, número y colonia.' },
  { campo: 'ciudad', etiqueta: 'Ciudad', falta: 'Escribe la ciudad.', max: 100, autocompletar: 'address-level2' },
  { campo: 'estado', etiqueta: 'Estado', falta: 'Escribe el estado.', max: 60, autocompletar: 'address-level1' },
  { campo: 'codigoPostal', etiqueta: 'Código postal', falta: 'El código postal debe tener cinco dígitos.', max: 5, autocompletar: 'postal-code', ayuda: 'Cinco dígitos.' },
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
  for (const { campo, falta } of CAMPOS_DOMICILIO) if (!n[campo]) errores[campo] = falta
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
