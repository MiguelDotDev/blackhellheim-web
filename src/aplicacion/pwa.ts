import { ref } from 'vue'
import { Workbox } from 'workbox-window'

/** Hay una versión publicada distinta de la que está en pantalla. */
export const hayVersionNueva = ref(false)
let aplicar = () => {}
export const actualizar = () => aplicar()

/**
 * Registro propio en lugar de `virtual:pwa-register`: el del plugin recarga toda pestaña que haya visto el aviso
 * en cuanto cualquiera actualiza. Aquí solo recarga la pestaña donde se pulsó.
 */
export function registrarServiceWorker(wb = new Workbox('/sw.js'), recargar = () => window.location.reload()) {
  let pedida = false
  let activada = false // otra pestaña ya activó la versión nueva
  wb.addEventListener('waiting', () => (hayVersionNueva.value = true))
  // Sin clientsClaim, el control solo cambia cuando se activa una versión nueva.
  wb.addEventListener('controlling', () => {
    if (pedida) return recargar()
    activada = hayVersionNueva.value = true
  })
  aplicar = () => {
    if (activada) return recargar()
    pedida = true
    wb.messageSkipWaiting()
  }
  wb.register({ immediate: true })
    .then((registro) => {
      // La app instalada puede pasar días abierta sin navegar: se busca versión nueva al volver a ella.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') registro?.update().catch(() => {}) // sin red: se reintenta luego
      })
    })
    .catch(() => {}) // sin service worker la tienda funciona igual, solo en línea
}
