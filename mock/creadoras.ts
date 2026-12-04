import type { components } from '../src/compartido/api/generado/esquema.d.ts'
import type { problema as crearProblema, Peticion, Respuesta } from './respuestas.ts'

type Esquemas = components['schemas']
export type RespuestaCreadoras = Esquemas['CodigoValidoDto'] | Esquemas['CodigoCreadoraDto'] | Esquemas['PaginaCodigosCreadoraDto']

export const NO_DISPONIBLE = 'Ese código no está disponible.'
const FORMATO = 'El código tiene de 4 a 20 letras o números.'
const codigos = new Map<string, Esquemas['CodigoCreadoraDto']>()
const intentos = new Map<string, number[]>()

/** Mock: nacen «ANA10» (activo) y «VIEJO1» (inactivo). */
export function reiniciarCreadoras() {
  codigos.clear()
  intentos.clear()
  for (const [codigo, activo] of [['ANA10', true], ['VIEJO1', false]] as const)
    codigos.set(codigo, { codigo, nombreCreadora: 'Ana de Prueba', activo, creadoUtc: '2026-12-01T18:00:00Z' })
}
reiniciarCreadoras()

export const todosLosCodigos = () => [...codigos.values()]

export const normalizar = (texto: unknown) => {
  const t = typeof texto === 'string' ? texto.trim() : ''
  return /^[A-Za-z0-9]{4,20}$/.test(t) ? t.toUpperCase() : undefined
}
export const disponible = (codigo: string) => !!codigos.get(codigo)?.activo

/** 10 intentos por minuto y usuaria, como el API. */
export function validarCodigo(usuario: string, texto: unknown, problema: typeof crearProblema): Respuesta {
  const recientes = (intentos.get(usuario) ?? []).filter((t) => Date.now() - t < 60_000)
  if (recientes.length >= 10) {
    const r = problema(429, 'demasiadas_solicitudes', undefined, 'Demasiadas solicitudes.')
    return { ...r, cuerpo: { ...(r.cuerpo as Esquemas['ProblemDetails']), retryAfter: 60 } as Esquemas['ProblemDetails'] }
  }
  intentos.set(usuario, [...recientes, Date.now()])
  const codigo = normalizar(texto)
  if (!codigo || !disponible(codigo)) return problema(400, 'validacion', { codigo: [codigo ? NO_DISPONIBLE : FORMATO] })
  return { estado: 200, cuerpo: { codigo } }
}

export function responderAdminCodigos(metodo: string, { cuerpo = {}, consulta = {} }: Peticion, problema: typeof crearProblema): Respuesta | undefined {
  if (metodo === 'GET') {
    const pagina = Number(consulta.pagina ?? 1)
    const tamano = Number(consulta.tamano ?? 10)
    if (!Number.isInteger(pagina) || pagina < 1 || !Number.isInteger(tamano) || tamano < 1 || tamano > 50)
      return problema(400, 'validacion', { pagina: ['La página empieza en 1 y el tamaño va de 1 a 50.'] })
    const todos = [...codigos.values()].reverse()
    return { estado: 200, cuerpo: { elementos: todos.slice((pagina - 1) * tamano, pagina * tamano), pagina, tamano, total: todos.length } }
  }
  if (metodo !== 'POST') return undefined
  const codigo = normalizar(cuerpo.codigo)
  const nombre = cuerpo.nombreCreadora?.trim() ?? ''
  const errores: Record<string, string[]> = {}
  if (!codigo) errores.codigo = [FORMATO]
  if (!nombre) errores.nombreCreadora = ['El nombre de la creadora es obligatorio.']
  else if (nombre.length > 120) errores.nombreCreadora = ['Admite como máximo 120 caracteres.']
  if (!codigo || Object.keys(errores).length) return problema(400, 'validacion', errores)
  if (codigos.has(codigo)) return problema(409, 'codigo_creadora_duplicado', { codigo: ['Ese código ya existe.'] }, 'Ese código ya existe.')
  const nuevo = { codigo, nombreCreadora: nombre, activo: true, creadoUtc: new Date().toISOString() }
  codigos.set(codigo, nuevo)
  return { estado: 201, cuerpo: nuevo }
}
