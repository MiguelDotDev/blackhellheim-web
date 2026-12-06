import type { components } from '../src/compartido/api/generado/resenas.d.ts'
import { playera } from './catalogo.ts'
import type { Peticion, problema as Problema, Respuesta } from './respuestas.ts'

type Esquemas = components['schemas']
export type RespuestaResenas = Esquemas['PaginaResenasDto'] | Esquemas['MiResenaDto'] | Esquemas['PaginaResenasAdminDto']
type Resena = Esquemas['ResenaAdminDto'] & { usuario: string; alias: string | null }
const resenas = new Map<string, Resena>() // por usuaria; el mock solo tiene una playera
const ocultasBorradas = new Set<string>()
export function reiniciarResenas() {
  resenas.clear()
  ocultasBorradas.clear()
}

function paginar<T>(todos: T[], consulta: Record<string, string | undefined>) {
  const pagina = Number(consulta.pagina ?? 1)
  const tamano = Number(consulta.tamano ?? 10)
  if (!(pagina >= 1) || !(tamano >= 1 && tamano <= 50)) return undefined
  return { elementos: todos.slice((pagina - 1) * tamano, pagina * tamano), pagina, tamano, total: todos.length }
}
const publica = ({ autora, estrellas, comentario, creadaUtc, actualizadaUtc }: Resena) => ({ autora, estrellas, comentario, creadaUtc, actualizadaUtc })

export function listarResenas(slug: string, { consulta = {} }: Peticion, problema: typeof Problema): Respuesta {
  if (slug !== playera.slug) return problema(404, 'recurso_no_encontrado')
  const visibles = [...resenas.values()].filter((r) => !r.oculta).reverse()
  const p = paginar(visibles.map(publica), consulta)
  if (!p) return problema(400, 'solicitud_invalida')
  const promedio = visibles.length ? visibles.reduce((s, r) => s + r.estrellas, 0) / visibles.length : null
  const distribucion = [1, 2, 3, 4, 5].map((estrellas) => ({ estrellas, total: visibles.filter((r) => r.estrellas === estrellas).length }))
  return { estado: 200, cuerpo: { resumen: { promedio, total: visibles.length, distribucion }, ...p } }
}

/** Mock: solo «compradora@…» cuenta como compradora verificada. */
export function responderMiResena(metodo: string, slug: string, u: { id: string; correo: string }, { cuerpo, cabeceras = {} }: Peticion, problema: typeof Problema): Respuesta | undefined {
  const actual = resenas.get(u.id)
  if (metodo === 'DELETE') {
    if (actual?.oculta) ocultasBorradas.add(u.id)
    resenas.delete(u.id)
    return { estado: 204 }
  }
  if (slug !== playera.slug) return problema(404, 'recurso_no_encontrado')
  if (metodo === 'GET') {
    if (!actual) return problema(404, 'recurso_no_encontrado')
    const { estrellas, comentario, alias, oculta, creadaUtc, actualizadaUtc } = actual
    return { estado: 200, cuerpo: { estrellas, comentario, alias, oculta, creadaUtc, actualizadaUtc } }
  }
  if (metodo !== 'PUT') return undefined
  if (cabeceras['x-mock-fallo'] === '429') return problema(429, 'demasiadas_solicitudes')
  const c = (cuerpo ?? {}) as Partial<Esquemas['ResenaSolicitud']>
  const comentario = c.comentario?.trim() || null
  const alias = c.alias?.trim() || null
  const errores: Record<string, string[]> = {}
  if (!Number.isInteger(c.estrellas) || c.estrellas! < 1 || c.estrellas! > 5) errores.estrellas = ['Elige de 1 a 5 estrellas.']
  if ((comentario?.length ?? 0) > 1000) errores.comentario = ['Usa como máximo 1000 caracteres.']
  if (alias && (alias.length > 40 || alias.includes('@'))) errores.alias = ['Usa como máximo 40 caracteres, sin «@».']
  if (Object.keys(errores).length) return problema(400, 'solicitud_invalida', errores)
  if (!u.correo.startsWith('compradora@')) return problema(403, 'compra_requerida', undefined, 'Solo puedes reseñar un diseño que hayas comprado y pagado.')
  const ahora = new Date().toISOString()
  resenas.set(u.id, { id: actual?.id ?? crypto.randomUUID(), usuario: u.id, disenoSlug: playera.slug, disenoNombre: playera.nombre, autora: alias ?? 'Compradora verificada', alias, estrellas: c.estrellas!, comentario, oculta: actual?.oculta ?? ocultasBorradas.has(u.id), creadaUtc: actual?.creadaUtc ?? ahora, actualizadaUtc: ahora })
  return { estado: 204 }
}

export function responderAdminResenas(metodo: string, ruta: string, { consulta = {} }: Peticion, problema: typeof Problema): Respuesta | undefined {
  if (ruta === '/admin/resenas' && metodo === 'GET') {
    const todas = [...resenas.values()].filter((r) => consulta.oculta === undefined || String(r.oculta) === consulta.oculta).reverse()
    const p = paginar(todas.map((r) => ({ id: r.id, disenoSlug: r.disenoSlug, disenoNombre: r.disenoNombre, ...publica(r), oculta: r.oculta })), consulta)
    return p ? { estado: 200, cuerpo: p } : problema(400, 'solicitud_invalida')
  }
  const m = /^\/admin\/resenas\/([^/]+)\/(ocultar|mostrar)$/.exec(ruta)
  if (!m || metodo !== 'POST') return undefined
  const r = [...resenas.values()].find((x) => x.id === m[1])
  if (!r) return problema(404, 'recurso_no_encontrado')
  r.oculta = m[2] === 'ocultar'
  return { estado: 204 }
}
