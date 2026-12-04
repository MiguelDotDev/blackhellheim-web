import { defineStore } from 'pinia'
import { computed, ref, shallowRef, watch } from 'vue'
import { crearClienteApi } from '@/compartido/api'
import { useCarrito, type Linea } from '@/entidades/carrito'
import { useSesion } from '@/entidades/sesion'
import { cotizarEnvio, type MetodoEnvio } from '@/funcionalidades/cotizar-envio'
import { domicilioVacio, erroresDeServidor, type Domicilio, type ErroresDomicilio } from '@/funcionalidades/direccion-envio'
import { crearPedido, type Pedido } from '../api/crearPedido'
import { describirFallo, describirFalloDePedido, sinConfirmar, type Fallo } from './fallo'

export type LineaCheckout = NonNullable<ReturnType<typeof useCarrito>['servidor']>['lineas'][number]

/** Solo identificadores y cantidades: nunca precios (FR-005). */
export const solicitar = (lineas: Linea[]) => lineas.map(({ disenoSlug, varianteId, cantidad }) => ({ disenoSlug, varianteId, cantidad }))

interface Intento {
  clave: string
  firma: string
  lineas: LineaCheckout[]
  /** El API pudo haber vaciado el carrito: estas líneas sirven para reintentar (plan, D5). */
  pudoCrear: boolean
  carritoVaciado: boolean
}

/** Estado del checkout solo en memoria (plan, D1): son datos personales. */
export const useCheckout = defineStore('checkout', () => {
  const sesion = useSesion()
  const carrito = useCarrito()
  const paso = ref<'domicilio' | 'envio' | 'resumen'>('domicilio')
  const borrador = shallowRef<Domicilio>(domicilioVacio())
  const erroresDomicilio = shallowRef<ErroresDomicilio>()
  const metodos = shallowRef<MetodoEnvio[]>()
  const metodoId = ref('')
  /** Código de creadora: lo escrito, lo validado (normalizado) y su error. No participa en importes. */
  const codigoTexto = ref('')
  const codigo = ref('')
  const errorCodigo = ref('')
  const cotizando = ref(false)
  const fallo = shallowRef<Fallo>()
  const creando = ref(false)
  /** Un reintento chocó (409): el pedido anterior pudo haberse creado. */
  const revisarPedidos = ref(false)
  const pedido = shallowRef<Pedido>()
  const intento = shallowRef<Intento>()
  // shortcut: tras un 5xx sin pedido, si la persona vacía el carrito aún se ofrecen estas líneas; se resuelve si el API permite consultar por clave.
  const respaldo = computed(() => (intento.value?.pudoCrear ? intento.value.lineas : undefined))
  /** Las respuestas de cotizaciones anteriores se ignoran (plan, D2). */
  let version = 0

  const api = () => crearClienteApi(undefined, { obtenerToken: () => sesion.token, renovar: sesion.renovar })

  function descartar() {
    version++
    metodos.value = fallo.value = undefined
    revisarPedidos.value = false
    cotizando.value = creando.value = false
  }
  function olvidar() {
    intento.value = pedido.value = undefined
    if (paso.value === 'resumen') paso.value = 'envio'
  }
  function reiniciar() {
    descartar()
    olvidar()
    paso.value = 'domicilio'
    borrador.value = domicilioVacio()
    erroresDomicilio.value = undefined
    metodoId.value = codigoTexto.value = codigo.value = errorCodigo.value = ''
  }
  // Otra persona en el mismo navegador no debe ver lo capturado.
  watch(() => sesion.activa, (activa) => { if (!activa) reiniciar() })
  sesion.alIniciarSesion(reiniciar)
  // Carrito distinto al enviado, o con playeras tras haberse vaciado: lo que siga es otro pedido, con otra clave.
  watch(() => carrito.servidor, (c) => {
    const i = intento.value
    if (!i || !c) return
    if (!c.lineas.length) i.carritoVaciado = true
    else if (i.carritoVaciado || JSON.stringify(solicitar(c.lineas)) !== JSON.stringify(solicitar(i.lineas))) olvidar()
  })

  function conDomicilio(d: Domicilio) {
    borrador.value = d
    erroresDomicilio.value = fallo.value = undefined
    paso.value = 'envio'
  }
  function cambiarDomicilio() {
    descartar()
    pedido.value = undefined
    paso.value = 'domicilio'
  }
  function cambiarEnvio() {
    pedido.value = undefined
    paso.value = 'envio'
  }

  /** Con un 400 de domicilio regresa al formulario, con cada error en su campo. */
  function fallar(r: Parameters<typeof describirFallo>[0], describir = describirFallo) {
    fallo.value = describir(r)
    const porCampo = erroresDeServidor(r.errores)
    if (Object.keys(porCampo).length) {
      erroresDomicilio.value = porCampo
      paso.value = 'domicilio'
    }
  }

  async function crear(lineas: LineaCheckout[]) {
    if (creando.value) return
    // Sin código el cuerpo, y por tanto la firma, son los de siempre (spec 027, D4).
    const body = { domicilio: borrador.value, lineas: solicitar(lineas), metodoEnvioId: metodoId.value, ...(codigo.value && { codigoCreadora: codigo.value }) }
    const firma = JSON.stringify(body)
    const previo = intento.value?.firma === firma ? intento.value : undefined
    const actual: Intento = { clave: previo?.clave ?? crypto.randomUUID(), firma, lineas, pudoCrear: true, carritoVaciado: previo?.carritoVaciado ?? !carrito.servidor?.lineas.length }
    /** El intento anterior pudo crear el pedido (p. ej. se perdió la respuesta). */
    const pudoAntes = intento.value?.pudoCrear ?? false
    const reintento = intento.value !== undefined
    revisarPedidos.value = false
    intento.value = actual
    fallo.value = undefined
    errorCodigo.value = ''
    creando.value = true
    const mia = version
    const r = await crearPedido(api(), actual.clave, body)
    if (mia !== version) return
    creando.value = false
    if (r.ok) {
      pedido.value = r.data
      paso.value = 'resumen'
      // El API ya vació el carrito: solo se vuelve a leer, no se restaura.
      void carrito.cargar()
      return
    }
    // Si este intento o uno anterior pudo crear, el carrito puede estar ya vacío: las líneas se conservan para reintentar.
    const pudoCrear = sinConfirmar(r) || pudoAntes || !carrito.servidor?.lineas.length
    // Con un 409 la clave ya no sirve: sin firma, el siguiente intento estrena otra.
    intento.value = { ...actual, pudoCrear, firma: r.estado === 409 ? '' : firma }
    revisarPedidos.value = reintento && r.estado === 409
    const [porCodigo] = r.errores?.codigoCreadora ?? []
    if (porCodigo) {
      // Deja de estar aplicado, pero el texto sigue: la persona lo quita o lo corrige.
      codigo.value = ''
      errorCodigo.value = porCodigo
    }
    if (!porCodigo || Object.keys(r.errores!).length > 1) fallar(r, describirFalloDePedido)
    // El API pudo vaciar el carrito: se relee para que el contador diga la verdad.
    if (pudoCrear) void carrito.cargar()
    // El método dejó de existir: hay que volver a cotizar.
    if (r.errores?.metodoEnvioId) metodos.value = undefined
  }

  async function cotizar(lineas: Linea[]) {
    descartar()
    const mia = version
    cotizando.value = true
    const { ciudad, estado, codigoPostal } = borrador.value
    const r = await cotizarEnvio(api(), { domicilio: { ciudad, estado, codigoPostal }, lineas })
    if (mia !== version) return
    cotizando.value = false
    if (r.ok) {
      metodos.value = r.data
      if (!r.data.some((m) => m.id === metodoId.value)) metodoId.value = ''
      return
    }
    fallar(r)
  }

  return { paso, borrador, erroresDomicilio, metodos, metodoId, codigoTexto, codigo, errorCodigo, cotizando, fallo, creando, revisarPedidos, pedido, intento, respaldo, conDomicilio, cambiarDomicilio, cambiarEnvio, cotizar, crear, reiniciar }
})
