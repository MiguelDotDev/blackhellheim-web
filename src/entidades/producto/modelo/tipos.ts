import type { components, paths } from '@/compartido/api'

type Esquemas = components['schemas']
export type Playera = Esquemas['PlayeraDetalleDto']
export type ResumenPlayera = Esquemas['PlayeraResumenDto']
export type PaginaPlayeras = Esquemas['PaginaPlayerasDto']
export type Variante = Esquemas['VarianteCatalogoDto']
export type FiltrosCatalogo = NonNullable<paths['/catalogo/playeras']['get']['parameters']['query']>
