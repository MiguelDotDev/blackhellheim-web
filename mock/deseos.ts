import type { components } from '../src/compartido/api/generado/deseos.d.ts'
import { listarPlayeras, playera } from './catalogo.ts'
import type { Peticion, problema as Problema, Respuesta } from './respuestas.ts'

export type RespuestaDeseos = components['schemas']['PaginaDeseosDto']
const listas = new Map<string, string[]>()
export const reiniciarDeseos = () => listas.clear()

export function responderDeseos(metodo: string, ruta: string, usuario: string, { consulta = {}, cabeceras = {} }: Peticion, problema: typeof Problema): Respuesta | undefined {
  const forzado = Number(cabeceras['x-mock-fallo'])
  if (forzado === 409 || forzado === 404 || forzado === 500) return problema(forzado, 'fallo_simulado')
  const lista = listas.get(usuario) ?? []
  if (ruta === '/deseos' && metodo === 'GET') {
    const pagina = Number(consulta.pagina ?? 1)
    const tamano = Number(consulta.tamano ?? 12)
    if (!(pagina >= 1) || !(tamano >= 1 && tamano <= 50)) return problema(400, 'solicitud_invalida')
    const r = listarPlayeras({})
    const resumenes = 'pagina' in r ? r.pagina.elementos : []
    const todos = lista.flatMap((s) => resumenes.filter((p) => p.slug === s)).map(({ slug, nombre, imagenUrl, precioDesdeMxn }) => ({ slug, nombre, imagenUrl, precioDesdeMxn }))
    return { estado: 200, cuerpo: { elementos: todos.slice((pagina - 1) * tamano, pagina * tamano), pagina, tamano, total: todos.length } }
  }
  const slug = /^\/deseos\/([^/]+)$/.exec(ruta)?.[1]
  if (!slug) return undefined
  if (metodo === 'DELETE') listas.set(usuario, lista.filter((s) => s !== slug))
  else if (metodo === 'PUT') {
    if (slug !== playera.slug) return problema(404, 'recurso_no_encontrado', undefined, 'No existe una playera con ese slug.')
    if (!lista.includes(slug)) listas.set(usuario, [slug, ...lista])
  } else return undefined
  return { estado: 204 }
}
