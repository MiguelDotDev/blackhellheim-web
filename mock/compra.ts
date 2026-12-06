import type { components } from '../src/compartido/api/generado/esquema.d.ts'
import { playera } from './catalogo.ts'
import { disponible, NO_DISPONIBLE, normalizar, validarCodigo } from './creadoras.ts'
import type { problema as crearProblema, Peticion, Respuesta } from './respuestas.ts'

import type { components as conEnvios } from '../src/compartido/api/generado/pedidos.d.ts'

type Esquemas = components['schemas']
type PedidoConEnvios = Esquemas['PedidoDto'] & { envios: conEnvios['schemas']['SeguimientoEnvioDto'][] }
/** Dos paquetes: uno con enlace https y otro solo con guía (sin paquetería ni enlace), como puede llegar de Printful. */
const ENVIOS_EJEMPLO = (desde: number) => [
  { transportista: 'DHL', numero: '1234567890', url: 'https://rastreo.ejemplo.com/1234567890', enviadoUtc: new Date(desde + 172_800_000).toISOString() },
  { transportista: null, numero: 'GUIA-0002', url: null, enviadoUtc: new Date(desde + 190_800_000).toISOString() },
]
type Linea = Esquemas['LineaFusionSolicitud']
export type CuerpoCompra = { cantidad?: number; lineas?: unknown; domicilio?: unknown; metodoEnvioId?: string; codigo?: string; nombreCreadora?: string; codigoCreadora?: string | null }
export type RespuestaCompra =
  | Esquemas['CarritoDto'] | Esquemas['FusionResultadoDto'] | Esquemas['MetodoEnvioDto'][] | Esquemas['PedidoDto'] | Esquemas['PaginaPedidosDto'] | Esquemas['SesionPagoDto']

const MAX_LINEAS = 20
const MAX_CANTIDAD = 10
const ESTADOS: Esquemas['PedidoDto']['estado'][] = ['PendientePago', 'Pagado', 'EnProduccion', 'Enviado', 'Entregado', 'Cancelado', 'Reembolsado']
const carritos = new Map<string, Linea[]>()
export const pedidos = new Map<string, { usuario: string; clave: string; huella: string; pedido: PedidoConEnvios }>()
export function reiniciarCompra() {
  carritos.clear()
  pedidos.clear()
}

/** Pedidos de ejemplo, uno por estado en cada vuelta; el primero es el más reciente. */
export function sembrarPedidos(usuario: string, cuantos = 23) {
  const ids: string[] = []
  for (let i = cuantos - 1; i >= 0; i--) {
    const estado = ESTADOS[i % ESTADOS.length]
    const creado = Date.UTC(2026, 10, 30, 18) - i * 86_400_000
    const [l] = carritoDto([{ disenoSlug: playera.slug, varianteId: playera.variantes[0].varianteId, cantidad: 1 }]).lineas
    const id = crypto.randomUUID()
    ids.unshift(id)
    pedidos.set(id, {
      usuario, clave: `semilla-${i}`, huella: '',
      pedido: {
        id, estado, codigoCreadora: i % 3 === 0 ? 'ANA10' : null, creadoUtc: new Date(creado).toISOString(),
        pagadoUtc: estado === 'PendientePago' || estado === 'Cancelado' ? null : new Date(creado + 600_000).toISOString(),
        lineas: [{ disenoSlug: l.disenoSlug, disenoNombre: l.disenoNombre, varianteId: l.varianteId, color: l.color, talla: l.talla, cantidad: l.cantidad, precioUnitarioMxn: l.precioUnitarioMxn as number }],
        subtotalMxn: l.subtotalMxn as number, envioMxn: 258, totalMxn: Number(l.subtotalMxn) + 258, metodoEnvioNombre: 'Envío estándar',
        envios: estado === 'Enviado' || estado === 'Entregado' ? ENVIOS_EJEMPLO(creado) : [],
        domicilio: { destinatario: 'Ana de Prueba', telefono: '5512345678', calle: 'Uno 1, Centro', ciudad: 'Puebla', estado: 'Puebla', codigoPostal: '72000' },
      },
    })
  }
  return ids
}

const buscar = (l: Linea) => (l.disenoSlug === playera.slug ? playera.variantes.find((v) => v.varianteId === l.varianteId) : undefined)
const misma = (a: Linea, b: Linea) => a.disenoSlug === b.disenoSlug && a.varianteId === b.varianteId
const enRango = (n: unknown, min = 1) => Number.isInteger(n) && (n as number) >= min && (n as number) <= MAX_CANTIDAD
const validas = (lineas: unknown): lineas is Linea[] =>
  Array.isArray(lineas) && lineas.length > 0 && lineas.length <= MAX_LINEAS && lineas.every((l: Linea) => buscar(l) && enRango(l.cantidad))

function carritoDto(lineas: Linea[]): Esquemas['CarritoDto'] {
  const detalle = lineas.map((l) => {
    const v = buscar(l)!
    const precio = v.precioMxn as number
    return { ...l, disenoNombre: playera.nombre, color: v.color, talla: v.talla, disponible: v.disponible, precioUnitarioMxn: precio, subtotalMxn: precio * Number(l.cantidad) }
  })
  return { lineas: detalle, totalMxn: detalle.reduce((t, l) => t + (l.disponible ? l.subtotalMxn : 0), 0) }
}

const avisoAduanal = 'Tu envío podría generar cargos aduanales o impuestos de importación que paga quien lo recibe y que no están incluidos en este costo.'
const metodos: Esquemas['MetodoEnvioDto'][] = [
  { id: 'STANDARD', nombre: 'Envío estándar', diasMinimos: 6, diasMaximos: 8, costoMxn: 258, avisoAduanal },
  { id: 'STANDARD_CARBON_OFFSET', nombre: 'Envío estándar con compensación de CO₂', diasMinimos: 6, diasMaximos: 8, costoMxn: 263, avisoAduanal },
]
/** Errores `domicilio.<campo>` como los nombra el API. */
function erroresDomicilio(d: Partial<Esquemas['DomicilioSolicitud']> | undefined, campos: (keyof Esquemas['DomicilioSolicitud'])[]) {
  const errores: Record<string, string[]> = {}
  for (const c of campos) if (!d?.[c]?.trim()) errores[`domicilio.${c}`] = ['Este dato es obligatorio.']
  if (!/^\d{5}$/.test(d?.codigoPostal ?? '')) errores['domicilio.codigoPostal'] = ['El código postal debe tener cinco dígitos.']
  return errores
}
const invalida = 'Uno o más campos no son válidos.'

// Códigos y mensajes del API real (ErrorUniforme).
const fallos = {
  502: ['proveedor_fallo', 'El proveedor de impresión no pudo atender la solicitud.'],
  503: ['proveedor_saturado', 'El proveedor de impresión está limitando las solicitudes. Intenta de nuevo en unos segundos.'],
  504: ['proveedor_tiempo_agotado', 'El proveedor de impresión tardó demasiado en responder.'],
} as const

const fallosPago = {
  400: ['validacion', 'Una línea del pedido ya no está disponible.'],
  409: ['conflicto', 'Ya hay una ficha de pago pendiente para este pedido.'],
  502: ['proveedor_fallo', 'La pasarela de pago no pudo atender la solicitud.'],
  503: ['pago_no_disponible', 'El pago no está disponible en este momento.'],
  504: ['proveedor_tiempo_agotado', 'La pasarela de pago tardó demasiado en responder.'],
} as const

/**
 * Carrito, envío, pedidos y pago (rutas con sesión). `x-mock-fallo: 502|503|504` fuerza un fallo del proveedor
 * (en el pago también 400 y 409). `x-mock-estado` en `GET /pedidos/{id}` cambia el estado del pedido, como haría el webhook; `x-mock-total` en el pago cambia su total.
 */
export function responderCompra(metodo: string, ruta: string, usuario: string, { cuerpo = {}, cabeceras = {}, consulta = {} }: Peticion, problema: typeof crearProblema): Respuesta | undefined {
  const fallo = Number(cabeceras['x-mock-fallo'])
  const tabla: Partial<Record<number, readonly [string, string]>> = /^\/pedidos\/[^/]+\/pago$/.test(ruta) ? fallosPago : fallos
  if (tabla[fallo]) {
    const [codigo, detalle] = tabla[fallo]!
    return problema(fallo as keyof typeof fallosPago, codigo, undefined, detalle)
  }
  const lineas = carritos.get(usuario) ?? []
  const guardar = (nuevas: Linea[]) => (carritos.set(usuario, nuevas), carritoDto(nuevas))

  if (ruta === '/carrito') {
    if (metodo === 'GET') return { estado: 200, cuerpo: carritoDto(lineas) }
    if (metodo === 'DELETE') return (carritos.delete(usuario), { estado: 204 })
  }
  const fijar = /^\/carrito\/lineas\/([^/]+)\/([^/]+)$/.exec(ruta)
  if (fijar && metodo === 'PUT') {
    const nueva = { disenoSlug: decodeURIComponent(fijar[1]), varianteId: decodeURIComponent(fijar[2]), cantidad: cuerpo.cantidad as number }
    if (!enRango(nueva.cantidad, 0)) return problema(400, 'validacion', { cantidad: ['La cantidad debe estar entre 0 y 10.'] })
    const otras = lineas.filter((l) => !misma(l, nueva))
    if (nueva.cantidad === 0) return { estado: 200, cuerpo: guardar(otras) }
    if (!buscar(nueva)) return problema(400, 'validacion', { varianteId: ['La variante no existe para ese diseño.'] })
    if (otras.length >= MAX_LINEAS) return problema(400, 'validacion', { lineas: ['El carrito admite 20 líneas.'] })
    const actualizadas = lineas.some((l) => misma(l, nueva)) ? lineas.map((l) => (misma(l, nueva) ? nueva : l)) : [...lineas, nueva]
    return { estado: 200, cuerpo: guardar(actualizadas) }
  }
  if (ruta === '/carrito/fusionar' && metodo === 'POST') {
    if (!Array.isArray(cuerpo.lineas) || cuerpo.lineas.length > MAX_LINEAS) return problema(400, 'validacion', { lineas: ['Envía hasta 20 líneas.'] })
    const suma = [...lineas]
    const omitidas: Esquemas['LineaOmitidaDto'][] = []
    for (const l of cuerpo.lineas as Linea[]) {
      if (!buscar(l) || !(Number(l.cantidad) >= 1)) {
        omitidas.push({ disenoSlug: l.disenoSlug, varianteId: l.varianteId, motivo: 'La playera o la variante ya no está disponible.' })
        continue
      }
      const i = suma.findIndex((x) => misma(x, l))
      const cantidad = Math.min(MAX_CANTIDAD, Number(l.cantidad) + (i < 0 ? 0 : Number(suma[i].cantidad)))
      if (i < 0) suma.push({ ...l, cantidad })
      else suma[i] = { ...l, cantidad }
    }
    if (suma.length > MAX_LINEAS) return problema(400, 'validacion', { lineas: ['El carrito admite 20 líneas.'] })
    return { estado: 200, cuerpo: { carrito: guardar(suma), omitidas } }
  }
  if (ruta === '/codigos-creadora/validar' && metodo === 'POST') return validarCodigo(usuario, cuerpo.codigo, problema)
  if (ruta === '/envios/cotizar' && metodo === 'POST') {
    const errores = erroresDomicilio(cuerpo.domicilio as Esquemas['DomicilioSolicitud'], ['ciudad'])
    if (!validas(cuerpo.lineas)) errores.lineas = ['Revisa las líneas.']
    if (Object.keys(errores).length) return problema(400, 'validacion', errores, invalida)
    return { estado: 200, cuerpo: metodos }
  }
  if (ruta === '/pedidos' && metodo === 'GET') {
    const pagina = Number(consulta.pagina ?? 1)
    const tamano = Number(consulta.tamano ?? 10)
    if (!Number.isInteger(pagina) || pagina < 1 || !Number.isInteger(tamano) || tamano < 1 || tamano > 50)
      return problema(400, 'validacion', { pagina: ['La página empieza en 1 y el tamaño va de 1 a 50.'] }, invalida)
    // `reverse` antes de ordenar: a igual fecha, el creado después va primero.
    const mios = [...pedidos.values()].filter((p) => p.usuario === usuario).reverse().map((p) => p.pedido)
      .sort((a, b) => b.creadoUtc.localeCompare(a.creadoUtc))
    const elementos = mios.slice((pagina - 1) * tamano, pagina * tamano).map((p) => ({
      id: p.id, creadoUtc: p.creadoUtc, estado: p.estado, totalMxn: p.totalMxn, lineas: p.lineas.length, piezas: p.lineas.reduce((n, l) => n + Number(l.cantidad), 0),
    }))
    return { estado: 200, cuerpo: { elementos, pagina, tamano, total: mios.length } satisfies Esquemas['PaginaPedidosDto'] }
  }
  if (ruta === '/pedidos' && metodo === 'POST') {
    const clave = cabeceras['idempotency-key'] ?? ''
    if (!clave || clave.length > 64) return problema(400, 'validacion', { 'Idempotency-Key': ['Envía una clave de 1 a 64 caracteres.'] })
    // Como el API: el código entra normalizado en la huella; vacío es «sin código».
    const { codigoCreadora, ...resto } = cuerpo
    const escrito = codigoCreadora?.trim() ?? ''
    const codigo = normalizar(escrito)
    if (escrito && !codigo) return problema(400, 'validacion', { codigoCreadora: ['El código tiene de 4 a 20 letras o números.'] }, invalida)
    const huella = JSON.stringify({ ...resto, codigoCreadora: codigo })
    const previo = [...pedidos.values()].find((p) => p.usuario === usuario && p.clave === clave)
    if (previo) return previo.huella === huella ? { estado: 200, cuerpo: previo.pedido } : problema(409, 'conflicto', undefined, 'Esa clave de idempotencia ya se usó con otro contenido.')
    const domicilio = cuerpo.domicilio as Esquemas['DomicilioSolicitud']
    const envio = metodos.find((m) => m.id === cuerpo.metodoEnvioId)
    const errores = erroresDomicilio(domicilio, ['destinatario', 'telefono', 'calle', 'ciudad', 'estado'])
    if (!validas(cuerpo.lineas)) errores.lineas = ['Revisa las líneas.']
    if (!envio) errores.metodoEnvioId = ['Ese método de envío ya no está disponible; vuelve a cotizar.']
    if (!validas(cuerpo.lineas) || !envio || Object.keys(errores).length) return problema(400, 'validacion', errores, invalida)
    if (codigo && !disponible(codigo)) return problema(400, 'validacion', { codigoCreadora: [NO_DISPONIBLE] }, invalida)
    const dto = carritoDto(cuerpo.lineas)
    const pedido: PedidoConEnvios = {
      id: crypto.randomUUID(), estado: 'PendientePago', domicilio, metodoEnvioNombre: envio.nombre, creadoUtc: new Date().toISOString(),
      pagadoUtc: null, codigoCreadora: codigo ?? null,
      lineas: dto.lineas.map((l) => ({ disenoSlug: l.disenoSlug, disenoNombre: l.disenoNombre, varianteId: l.varianteId, color: l.color, talla: l.talla, cantidad: l.cantidad, precioUnitarioMxn: l.precioUnitarioMxn as number })),
      envios: [], subtotalMxn: dto.totalMxn, envioMxn: envio.costoMxn, totalMxn: dto.totalMxn + Number(envio.costoMxn),
    }
    pedidos.set(pedido.id, { usuario, clave, huella, pedido })
    carritos.delete(usuario)
    return { estado: 201, cuerpo: pedido }
  }
  const uno = /^\/pedidos\/([^/]+)(\/pago)?$/.exec(ruta)
  if (uno) {
    const p = pedidos.get(uno[1])
    const mio = p?.usuario === usuario ? p.pedido : undefined
    if (!uno[2] && metodo === 'GET') {
      if (mio && cabeceras['x-mock-estado']) mio.estado = cabeceras['x-mock-estado'] as Esquemas['PedidoDto']['estado']
      return mio ? { estado: 200, cuerpo: { ...mio } } : problema(404, 'pedido_no_encontrado')
    }
    if (uno[2] && metodo === 'POST') {
      if (!mio) return problema(404, 'pedido_no_encontrado')
      if (mio.estado !== 'PendientePago') return problema(409, 'conflicto', undefined, 'El pedido ya no está pendiente de pago.')
      // Como el API al crear una sesión nueva: el total guardado puede cambiar.
      if (cabeceras['x-mock-total']) mio.totalMxn = Number(cabeceras['x-mock-total'])
      // La misma dirección en cada llamada, como el API mientras la sesión siga vigente.
      return { estado: 200, cuerpo: { url: `https://checkout.blackhellheim.invalid/${mio.id}`, expiraUtc: new Date(Date.now() + 3_600_000).toISOString() } satisfies Esquemas['SesionPagoDto'] }
    }
  }
}
