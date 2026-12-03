import { defineStore } from 'pinia'
import { ref, shallowRef, watch } from 'vue'
import { crearClienteApi } from '@/compartido/api'
import type { Linea } from '@/entidades/carrito'
import { useSesion } from '@/entidades/sesion'
import { cotizarEnvio, type MetodoEnvio } from '@/funcionalidades/cotizar-envio'
import { domicilioVacio, erroresDeServidor, type Domicilio, type ErroresDomicilio } from '@/funcionalidades/direccion-envio'
import { describirFallo, type Fallo } from './fallo'

/** Estado del checkout solo en memoria (plan, D1): son datos personales. */
export const useCheckout = defineStore('checkout', () => {
  const sesion = useSesion()
  const paso = ref<'domicilio' | 'envio'>('domicilio')
  const borrador = shallowRef<Domicilio>(domicilioVacio())
  const erroresDomicilio = shallowRef<ErroresDomicilio>()
  const metodos = shallowRef<MetodoEnvio[]>()
  const metodoId = ref('')
  const cotizando = ref(false)
  const fallo = shallowRef<Fallo>()
  /** Las respuestas de cotizaciones anteriores se ignoran (plan, D2). */
  let version = 0

  const api = () => crearClienteApi(undefined, { obtenerToken: () => sesion.token, renovar: sesion.renovar })

  function descartar() {
    version++
    metodos.value = fallo.value = undefined
    cotizando.value = false
  }
  function reiniciar() {
    descartar()
    paso.value = 'domicilio'
    borrador.value = domicilioVacio()
    erroresDomicilio.value = undefined
    metodoId.value = ''
  }
  // Otra persona en el mismo navegador no debe ver lo capturado.
  watch(() => sesion.activa, (activa) => { if (!activa) reiniciar() })
  sesion.alIniciarSesion(reiniciar)

  function conDomicilio(d: Domicilio) {
    borrador.value = d
    erroresDomicilio.value = fallo.value = undefined
    paso.value = 'envio'
  }
  function cambiarDomicilio() {
    descartar()
    paso.value = 'domicilio'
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
    fallo.value = describirFallo(r)
    const porCampo = erroresDeServidor(r.errores)
    if (Object.keys(porCampo).length) {
      erroresDomicilio.value = porCampo
      paso.value = 'domicilio'
    }
  }

  return { paso, borrador, erroresDomicilio, metodos, metodoId, cotizando, fallo, conDomicilio, cambiarDomicilio, cotizar, reiniciar }
})
