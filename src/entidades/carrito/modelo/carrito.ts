import { defineStore } from 'pinia'
import { computed, onScopeDispose, ref, shallowRef } from 'vue'
import { crearCarritoLocal } from '../api/local'
import { crearCarritoRemoto, type Carrito, type LineaOmitida } from '../api/remoto'
import type { Resultado } from '@/compartido/api'
import { cantidadValida, MAX_CANTIDAD, MAX_LINEAS, misma, type ClaveLinea, type Linea } from './lineas'

export type ResultadoCarrito = { ok: true } | { ok: false; mensaje: string }
const bien: ResultadoCarrito = { ok: true }
const mal = (mensaje: string): ResultadoCarrito => ({ ok: false, mensaje })
const topeCantidad = `La cantidad va de 1 a ${MAX_CANTIDAD} por playera.`
const topeLineas = `El carrito admite ${MAX_LINEAS} playeras distintas.`

function motivoDe(r: Extract<Resultado<unknown>, { ok: false }>) {
  if (r.estado === 0) return 'No hay conexión con el servidor.'
  return Object.values(r.errores ?? {})[0]?.[0] ?? r.detalle ?? 'No pudimos actualizar el carrito.'
}

/** Resta lo ya fusionado; conserva lo que se haya agregado entretanto (otra pestaña). */
const restar = (actuales: Linea[], enviadas: Linea[]) =>
  actuales
    .map((l) => ({ ...l, cantidad: Number(l.cantidad) - Number(enviadas.find((e) => misma(e, l))?.cantidad ?? 0) }))
    .filter((l) => l.cantidad > 0)

/** Web Locks: dos pestañas no envían a la vez el mismo carrito local. */
const conCerrojo = <T>(tarea: () => Promise<T>): Promise<T> =>
  globalThis.navigator?.locks ? (navigator.locks.request('bhh-carrito-fusion', tarea) as Promise<T>) : tarea()

export const useCarrito = defineStore('carrito', () => {
  const local = crearCarritoLocal()
  const locales = shallowRef<Linea[]>([])
  const persistente = ref(true)
  const remoto = shallowRef<Carrito>()
  const api = shallowRef<ReturnType<typeof crearCarritoRemoto>>()
  const modo = computed(() => (api.value ? 'servidor' : 'local'))
  const omitidas = shallowRef<LineaOmitida[]>([])
  const avisoFusion = ref('')
  const error = ref('')
  /** Cambia al entrar o salir de la sesión: las respuestas anteriores se ignoran. */
  let version = 0

  const lineas = computed<Linea[]>(() => (api.value ? (remoto.value?.lineas ?? []) : locales.value))
  /** Líneas del navegador que aún no se han podido fusionar. */
  const pendientes = computed(() => (api.value ? locales.value : []))
  const cuantas = computed(() => lineas.value.length)

  // Una operación a la vez, en el orden en que se pidieron.
  let cola: Promise<unknown> = Promise.resolve()
  function enCola<T>(tarea: () => Promise<T>) {
    const p = cola.then(tarea)
    cola = p.catch(() => undefined)
    return p
  }

  const canal = typeof BroadcastChannel === 'function' ? new BroadcastChannel('bhh-carrito') : undefined
  function adoptar(r: { lineas: Linea[]; persistente: boolean }) {
    locales.value = r.lineas
    persistente.value = r.persistente
  }

  /** Ejecuta una operación del servidor y adopta su carrito, salvo que la sesión haya cambiado. */
  async function enServidor(operacion: (r: NonNullable<typeof api.value>) => Promise<Resultado<Carrito | undefined>>): Promise<ResultadoCarrito> {
    const mia = version
    const r = await operacion(api.value!)
    if (mia !== version) return mal('La sesión cambió. Revisa tu carrito.')
    if (!r.ok) return mal(motivoDe(r))
    remoto.value = r.data
    error.value = ''
    return bien
  }
  async function refrescar() {
    const r = await enServidor((s) => s.obtener())
    if (!r.ok && api.value) error.value = r.mensaje
  }
  const cargar = () => enCola(async () => {
    adoptar(await local.leer())
    if (api.value) await refrescar()
  })

  /**
   * Envía el carrito del navegador a `POST /carrito/fusionar` y lo vacía solo tras una respuesta correcta.
   * La fusión SUMA cantidades y no es idempotente: si el servidor la aplica y la respuesta se pierde,
   * un reintento puede duplicarlas. El cliente no puede distinguirlo; lo tendría que resolver el API.
   */
  const fusionar = () => enCola(() => conCerrojo(async () => {
    const servidor = api.value
    if (!servidor) return
    const mia = version
    adoptar(await local.leer())
    const enviadas = locales.value
    if (!enviadas.length) return refrescar()
    const r = await servidor.fusionar(enviadas)
    if (r.ok) {
      adoptar(await local.mutar((a) => restar(a, enviadas)))
      canal?.postMessage('cambio')
    }
    if (mia !== version) return
    if (r.ok) {
      remoto.value = r.data.carrito
      omitidas.value = r.data.omitidas
      avisoFusion.value = error.value = ''
    } else {
      avisoFusion.value = `No pudimos unir el carrito de este navegador con tu cuenta: se conserva aquí. ${motivoDe(r)}`
      await refrescar()
    }
  }))

  function reiniciar(nueva?: ReturnType<typeof crearCarritoRemoto>) {
    version++
    api.value = nueva
    remoto.value = undefined
    omitidas.value = []
    avisoFusion.value = error.value = ''
  }
  if (canal) canal.onmessage = () => void cargar()
  onScopeDispose(() => canal?.close())

  /** `cambio` devuelve las líneas nuevas o el motivo por el que no se puede. */
  async function mutarLocal(cambio: (l: Linea[]) => Linea[] | string): Promise<ResultadoCarrito> {
    let motivo = ''
    adoptar(await local.mutar((actuales) => {
      const r = cambio(actuales)
      if (typeof r !== 'string') return r
      motivo = r
      return actuales
    }))
    if (motivo) return mal(motivo)
    canal?.postMessage('cambio')
    return bien
  }

  /** En cola y según el modo vigente al ejecutarse. */
  const segunModo = (enLocal: () => Promise<ResultadoCarrito>, enRemoto: () => Promise<ResultadoCarrito>) =>
    enCola(() => (api.value ? enRemoto() : enLocal()))

  return {
    lineas, cuantas, persistente, modo, servidor: remoto, pendientes, omitidas, avisoFusion, error, cargar, fusionar,
    conectar(cliente: Parameters<typeof crearCarritoRemoto>[0]) {
      reiniciar(crearCarritoRemoto(cliente))
      return fusionar()
    },
    desconectar() {
      reiniciar()
      return cargar()
    },
    agregar: ({ disenoSlug, varianteId }: ClaveLinea, cantidad = 1) => {
      const nueva = { disenoSlug, varianteId, cantidad }
      return segunModo(
        () => mutarLocal((actuales) => {
          const previa = actuales.find((l) => misma(l, nueva))
          if (!previa) return actuales.length >= MAX_LINEAS ? topeLineas : [...actuales, { ...nueva, cantidad: Math.min(cantidad, MAX_CANTIDAD) }]
          if (Number(previa.cantidad) >= MAX_CANTIDAD) return topeCantidad
          return actuales.map((l) => (l === previa ? { ...l, cantidad: Math.min(Number(l.cantidad) + cantidad, MAX_CANTIDAD) } : l))
        }),
        async () => {
          // El PUT fija la cantidad: se parte del carrito recién leído para no rebajarlo.
          const leido = await enServidor((s) => s.obtener())
          if (!leido.ok) return leido
          const previa = Number(lineas.value.find((l) => misma(l, nueva))?.cantidad ?? 0)
          if (previa >= MAX_CANTIDAD) return mal(topeCantidad)
          return enServidor((s) => s.fijar(nueva, Math.min(previa + cantidad, MAX_CANTIDAD)))
        },
      )
    },
    cambiarCantidad: (linea: ClaveLinea, cantidad: number) =>
      cantidadValida(cantidad)
        ? segunModo(
            () => mutarLocal((a) => a.map((l) => (misma(l, linea) ? { ...l, cantidad } : l))),
            () => enServidor((s) => s.fijar(linea, cantidad)),
          )
        : Promise.resolve(mal(topeCantidad)),
    quitar: (linea: ClaveLinea) =>
      segunModo(() => mutarLocal((a) => a.filter((l) => !misma(l, linea))), () => enServidor((s) => s.fijar(linea, 0))),
    quitarPendiente: (linea: ClaveLinea) => enCola(() => mutarLocal((a) => a.filter((l) => !misma(l, linea)))),
    vaciar: () => segunModo(() => mutarLocal(() => []), () => enServidor((s) => s.vaciar())),
  }
})
