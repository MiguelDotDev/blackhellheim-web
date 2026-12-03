import { defineStore } from 'pinia'
import { ref, shallowRef, watch } from 'vue'
import { useSesion } from '@/entidades/sesion'
import { domicilioVacio, type Domicilio } from '@/funcionalidades/direccion-envio'

/** Estado del checkout solo en memoria (plan, D1): son datos personales. */
export const useCheckout = defineStore('checkout', () => {
  const sesion = useSesion()
  const paso = ref<'domicilio' | 'envio'>('domicilio')
  const borrador = shallowRef<Domicilio>(domicilioVacio())

  function reiniciar() {
    paso.value = 'domicilio'
    borrador.value = domicilioVacio()
  }
  // Otra persona en el mismo navegador no debe ver lo capturado.
  watch(() => sesion.activa, (activa) => { if (!activa) reiniciar() })
  sesion.alIniciarSesion(reiniciar)

  return { paso, borrador, reiniciar }
})
