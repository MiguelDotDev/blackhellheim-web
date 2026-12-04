import type { components } from '@/compartido/api'

type Esquemas = components['schemas']
export type Diseno = Esquemas['DisenoDto']
export type VarianteDiseno = Esquemas['VarianteDisenoDto']
export type SolicitudDiseno = Esquemas['DisenoSolicitud']
export type ArteSubido = Esquemas['ArteDto']
export type VariantePrintful = Esquemas['VariantePrintfulDto']
export type ProductoPrintful = Esquemas['ProductoPrintfulDto']

export type { Resultado } from '@/compartido/api'
