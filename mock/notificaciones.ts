import type { components } from '../src/compartido/api/generado/notificaciones.d.ts'
import type { Peticion, problema as Problema, Respuesta } from './respuestas.ts'

export type RespuestaNotificaciones = components['schemas']['PaginaNotificacionesDto']
type Aviso = components['schemas']['NotificacionDto']
const bandejas = new Map<string, Aviso[]>()
export const reiniciarNotificaciones = () => bandejas.clear()

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
/** Tres avisos de muestra la primera vez que alguien abre su bandeja. */
const sembrar = (): Aviso[] => (['Enviado', 'EnProduccion', 'Pagado'] as const).map((tipo, i) => ({
  id: id(i + 1),
  tipo,
  titulo: `Tu pedido está en estado ${tipo}`,
  texto: 'Aviso de muestra del servidor de pruebas.',
  pedidoId: null,
  creadaUtc: new Date(Date.UTC(2026, 0, 3 - i)).toISOString(),
  leidaUtc: null,
}))

export function responderNotificaciones(metodo: string, ruta: string, usuario: string, { consulta = {}, cabeceras = {} }: Peticion, problema: typeof Problema): Respuesta | undefined {
  if (Number(cabeceras['x-mock-fallo']) === 500) return problema(500, 'fallo_simulado')
  const bandeja = bandejas.get(usuario) ?? bandejas.set(usuario, sembrar()).get(usuario)!
  if (ruta === '/notificaciones' && metodo === 'GET') {
    const pagina = Number(consulta.pagina ?? 1)
    const tamano = Number(consulta.tamano ?? 20)
    if (!(pagina >= 1) || !(tamano >= 1 && tamano <= 100)) return problema(400, 'solicitud_invalida')
    const visibles = consulta.soloNoLeidas === 'true' ? bandeja.filter((a) => !a.leidaUtc) : bandeja
    const cuerpo: RespuestaNotificaciones = { elementos: visibles.slice((pagina - 1) * tamano, pagina * tamano), pagina, tamano, total: visibles.length, noLeidas: bandeja.filter((a) => !a.leidaUtc).length }
    return { estado: 200, cuerpo }
  }
  if (metodo !== 'POST') return undefined
  const ahora = new Date().toISOString()
  if (ruta === '/notificaciones/leer-todas') {
    bandeja.forEach((a) => { a.leidaUtc ??= ahora })
    return { estado: 204 }
  }
  const objetivo = /^\/notificaciones\/([^/]+)\/leer$/.exec(ruta)?.[1]
  if (!objetivo) return undefined
  const aviso = bandeja.find((a) => a.id === objetivo)
  if (!aviso) return problema(404, 'recurso_no_encontrado')
  aviso.leidaUtc ??= ahora
  return { estado: 204 }
}
