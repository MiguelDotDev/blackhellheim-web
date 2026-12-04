import type { components } from '../src/compartido/api/generado/esquema.d.ts'
import { pedidos } from './compra.ts'
import { normalizar, todosLosCodigos } from './creadoras.ts'
import type { problema as crearProblema, Peticion, Respuesta } from './respuestas.ts'

type Esquemas = components['schemas']
type Estado = Esquemas['PedidoDto']['estado']
export type RespuestaAdminPedidos = Esquemas['PaginaPedidosAdminDto'] | Esquemas['PedidoAdminDto'] | Esquemas['VentasDto']

const ESTADOS: string[] = ['PendientePago', 'Pagado', 'EnProduccion', 'Enviado', 'Entregado', 'Cancelado', 'Reembolsado']
const COMPRAS: Estado[] = ['Pagado', 'EnProduccion', 'Enviado', 'Entregado']
const sinCache = { 'cache-control': 'no-store' }
const fallos = {
  404: ['pedido_no_encontrado', 'El pedido no existe.'],
  409: ['conflicto', 'El pedido cambió mientras se procesaba.'],
  429: ['demasiadas_solicitudes', 'Demasiadas solicitudes.'],
  500: ['error_interno', 'Ocurrió un error inesperado.'],
  503: ['servicio_no_disponible', 'El servicio no está disponible.'],
} as const

type Guardado = typeof pedidos extends Map<string, infer V> ? V : never
const resumen = ({ usuario, pedido: p }: Guardado): Esquemas['PedidoAdminResumenDto'] => ({
  id: p.id, clienteId: usuario, creadoUtc: p.creadoUtc, estado: p.estado, totalMxn: p.totalMxn,
  piezas: p.lineas.reduce((n, l) => n + Number(l.cantidad), 0), codigoCreadora: p.codigoCreadora,
})
const detalle = (g: Guardado): Esquemas['PedidoAdminDto'] => ({
  ...resumen(g), lineas: g.pedido.lineas, subtotalMxn: g.pedido.subtotalMxn, envioMxn: g.pedido.envioMxn,
  metodoEnvioNombre: g.pedido.metodoEnvioNombre, domicilio: g.pedido.domicilio, pagadoUtc: g.pedido.pagadoUtc,
  actualizadoUtc: g.pedido.pagadoUtc ?? g.pedido.creadoUtc,
})
const suma = (lista: Guardado[]) => lista.reduce((t, g) => t + Number(g.pedido.totalMxn), 0)

/** Administración de pedidos y ventas (ya con rol comprobado). `x-mock-fallo: 404|409|429|500|503` fuerza el fallo. */
export function responderAdminPedidos(metodo: string, ruta: string, { cabeceras = {}, consulta = {} }: Peticion, problema: typeof crearProblema): Respuesta | undefined {
  const forzado = Number(cabeceras['x-mock-fallo']) as keyof typeof fallos
  if (fallos[forzado]) return problema(forzado, fallos[forzado][0], undefined, fallos[forzado][1])
  // `reverse` antes de ordenar: a igual fecha, el creado después va primero.
  const todos = [...pedidos.values()].reverse().sort((a, b) => b.pedido.creadoUtc.localeCompare(a.pedido.creadoUtc))
  if (metodo === 'GET' && ruta === '/admin/ventas') {
    const entregados = todos.filter((g) => g.pedido.estado === 'Entregado')
    const porCodigo = todosLosCodigos().sort((a, b) => a.codigo.localeCompare(b.codigo)).map(({ codigo, nombreCreadora, activo }) => {
      const compras = todos.filter((g) => g.pedido.codigoCreadora === codigo && COMPRAS.includes(g.pedido.estado))
      const ventas = compras.filter((g) => g.pedido.estado === 'Entregado')
      return { codigo, nombreCreadora, activo, pedidosEntregados: ventas.length, totalEntregadoMxn: suma(ventas), compras: compras.length, totalComprasMxn: suma(compras) }
    })
    return { estado: 200, cuerpo: { pedidosEntregados: entregados.length, totalEntregadoMxn: suma(entregados), porCodigo } }
  }
  if (metodo === 'GET' && ruta === '/admin/pedidos') {
    const pagina = Number(consulta.pagina ?? 1)
    const tamano = Number(consulta.tamano ?? 10)
    const codigo = consulta.codigo === undefined ? undefined : normalizar(consulta.codigo)
    const errores: Record<string, string[]> = {}
    if (!Number.isInteger(pagina) || pagina < 1) errores.pagina = ['La página empieza en 1.']
    if (!Number.isInteger(tamano) || tamano < 1 || tamano > 50) errores.tamano = ['El tamaño va de 1 a 50.']
    if (consulta.estado !== undefined && !ESTADOS.includes(consulta.estado)) errores.estado = ['Estado no admitido.']
    if (consulta.codigo !== undefined && !codigo) errores.codigo = ['El código tiene de 4 a 20 letras o números.']
    if (Object.keys(errores).length) return problema(400, 'validacion', errores)
    const filtrados = todos.filter(({ pedido: p }) =>
      (!consulta.estado || p.estado === consulta.estado) && (!codigo || p.codigoCreadora === codigo) && (consulta.soloCompras !== 'true' || COMPRAS.includes(p.estado)))
    return { estado: 200, cuerpo: { elementos: filtrados.slice((pagina - 1) * tamano, pagina * tamano).map(resumen), pagina, tamano, total: filtrados.length } }
  }
  const m = /^\/admin\/pedidos\/([^/]+)(\/entregar)?$/.exec(ruta)
  if (!m || metodo !== (m[2] ? 'POST' : 'GET')) return undefined
  const g = pedidos.get(m[1])
  if (!g) return problema(404, 'pedido_no_encontrado', undefined, 'El pedido no existe.')
  if (m[2]) {
    if (g.pedido.estado !== 'Enviado') return problema(409, 'transicion_invalida', undefined, `No se puede marcar como entregado un pedido en estado ${g.pedido.estado}.`)
    g.pedido.estado = 'Entregado'
  }
  return { estado: 200, cuerpo: detalle(g), cabeceras: sinCache }
}
