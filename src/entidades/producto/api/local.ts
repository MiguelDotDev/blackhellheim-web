import { crearAlmacenLocal } from '@/compartido/lib'
import type { Playera, ResumenPlayera } from '../modelo/tipos'

// shortcut: se guarda el DTO tal cual; si el contrato cambia de forma incompatible, cambiar el sufijo de la clave.
const resumenes = crearAlmacenLocal<ResumenPlayera>('resumenes-v1', 100)
const fichas = crearAlmacenLocal<Playera>('fichas-v1', 30)

export const guardarResumenes = (lista: ResumenPlayera[]) => resumenes.guardar(lista.map((p) => [p.slug, p]))
export const leerResumenes = () => resumenes.leer()
export const guardarFicha = (p: Playera) => fichas.guardar([[p.slug, p]])
export const leerFicha = async (slug: string) => (await fichas.leer()).find((r) => r.id === slug)
/** El API ya no la tiene: no se sigue enseñando. */
export const olvidarPlayera = (slug: string) => Promise.all([resumenes.borrar(slug), fichas.borrar(slug)])
