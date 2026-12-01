import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import { crearClienteApi, type Resultado } from '@/compartido/api'
import { listarPlayeras, type FiltrosCatalogo, type PaginaPlayeras } from '@/entidades/producto'

type Fallo = Extract<Resultado<never>, { ok: false }>

/** Estado del catálogo; HU-39 lo reutilizará para verlo sin conexión. */
export const useCatalogo = defineStore('catalogo', () => {
  const datos = shallowRef<PaginaPlayeras>()
  const cargando = ref(false)
  const fallo = shallowRef<Fallo>()
  let ultima = 0

  async function cargar(filtros: FiltrosCatalogo) {
    const peticion = ++ultima
    cargando.value = true
    fallo.value = undefined
    const r = await listarPlayeras(crearClienteApi(), filtros)
    if (peticion !== ultima) return // llegó tarde: ya hay otra búsqueda
    if (r.ok) datos.value = r.data
    else fallo.value = r // lo ya mostrado se conserva
    cargando.value = false
  }

  return { datos, cargando, fallo, cargar }
})
