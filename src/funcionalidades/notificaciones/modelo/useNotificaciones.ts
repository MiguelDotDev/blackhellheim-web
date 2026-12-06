import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { useSesion } from '@/entidades/sesion'
import { listarNotificaciones } from '../api/notificaciones'

/** Mínimo entre dos consultas del contador: sondeo suave, sin intervalos. */
const TOPE_MS = 30_000

/** Cuántos avisos sin leer tiene la cliente, solo en memoria. */
export const useNotificaciones = defineStore('notificaciones', () => {
  const sesion = useSesion()
  const noLeidas = ref(0)
  const sinRed = ref(!navigator.onLine)
  let ultima = 0
  let enVuelo = false
  /** Lo que llegue de una sesión anterior se ignora. */
  let version = 0

  async function refrescar(forzar = false) {
    if (!sesion.activa || sinRed.value || enVuelo || (!forzar && Date.now() - ultima < TOPE_MS)) return
    const mia = version
    enVuelo = true
    ultima = Date.now()
    const r = await listarNotificaciones(sesion, 1, 1)
    enVuelo = false
    // Si falla se conserva el número anterior.
    if (mia === version && r.ok) noLeidas.value = r.data.noLeidas
  }
  function olvidar() {
    version++
    noLeidas.value = 0
    ultima = 0
    enVuelo = false
  }
  watch(() => sesion.activa, (activa) => { if (!activa) olvidar() })
  sesion.alIniciarSesion(() => {
    olvidar()
    void refrescar(true)
  })
  window.addEventListener('offline', () => (sinRed.value = true))
  window.addEventListener('online', () => {
    sinRed.value = false
    void refrescar(true)
  })

  return { noLeidas, sinRed, refrescar }
})
