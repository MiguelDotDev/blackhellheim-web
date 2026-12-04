import { defineStore } from 'pinia'
import { reactive, ref, watch } from 'vue'
import { useSesion } from '@/entidades/sesion'
import { cambiarDeseo, describirFalloDeseo, listarDeseos } from '../api/deseos'

/** Qué playeras están en la lista, solo en memoria. El máximo del API (100) cabe en dos páginas de 50. */
export const useDeseos = defineStore('deseos', () => {
  const sesion = useSesion()
  const marcados = reactive(new Set<string>())
  const estado = ref<'sin-cargar' | 'cargando' | 'lista' | 'fallo'>('sin-cargar')
  const sinRed = ref(!navigator.onLine)
  const enVuelo = new Set<string>()
  /** Lo que llegue de una sesión anterior se ignora. */
  let version = 0

  async function cargar() {
    if (!sesion.activa || sinRed.value || estado.value === 'cargando' || estado.value === 'lista') return
    const mia = version
    estado.value = 'cargando'
    const slugs: string[] = []
    for (const pagina of [1, 2]) {
      const r = await listarDeseos(sesion, pagina, 50)
      if (mia !== version) return
      if (!r.ok) return void (estado.value = 'fallo')
      slugs.push(...r.data.elementos.map((d) => d.slug))
      if (r.data.total <= pagina * 50) break
    }
    marcados.clear()
    slugs.forEach((s) => marcados.add(s))
    estado.value = 'lista'
  }
  function olvidar() {
    version++
    marcados.clear()
    enVuelo.clear()
    estado.value = 'sin-cargar'
  }
  watch(() => sesion.activa, (activa) => { if (!activa) olvidar() })
  sesion.alIniciarSesion(() => {
    olvidar()
    void cargar()
  })
  window.addEventListener('offline', () => (sinRed.value = true))
  window.addEventListener('online', () => {
    sinRed.value = false
    void cargar()
  })

  const marcar = (slug: string, si: boolean) => void (si ? marcados.add(slug) : marcados.delete(slug))

  /** Cambia primero y revierte si el servidor no acepta. Devuelve el aviso si falló. */
  async function cambiar(slug: string, quiero: boolean) {
    if (enVuelo.has(slug)) return
    const estaba = marcados.has(slug)
    const mia = version
    enVuelo.add(slug)
    marcar(slug, quiero)
    const r = await cambiarDeseo(sesion, slug, quiero)
    if (mia !== version) return
    enVuelo.delete(slug)
    if (r.ok) return
    marcar(slug, estaba)
    return describirFalloDeseo(r)
  }

  return { marcados, estado, sinRed, cargar, cambiar }
})
