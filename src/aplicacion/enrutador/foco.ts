import { nextTick, ref, watch } from 'vue'
import { useRouter } from 'vue-router'

/** Al entrar a `/acceso` con destino, y al salir de él, lleva el foco al `h1` y devuelve el texto a anunciar. */
export function useFocoDePagina() {
  const enrutador = useRouter()
  const anuncio = ref('')
  watch(enrutador.currentRoute, async (a, antes) => {
    if (!(a.name === 'acceso' && a.query.destino) && antes?.name !== 'acceso') return
    await nextTick()
    const titulo = document.querySelector<HTMLElement>('main h1')
    if (!titulo) return
    titulo.tabIndex = -1
    titulo.focus()
    anuncio.value = `Página: ${titulo.textContent?.trim()}`
  }, { immediate: true })
  return anuncio
}
