import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import { crearClienteApi, sinServidor, type Resultado } from '@/compartido/api'
import type { Guardado } from '@/compartido/lib'
import { guardarResumenes, leerResumenes, listarPlayeras, type FiltrosCatalogo, type PaginaPlayeras, type ResumenPlayera } from '@/entidades/producto'

type Fallo = Extract<Resultado<never>, { ok: false }>

/** Estado del catálogo. Sin servidor, `guardadas` son las vistas antes (HU-39). */
export const useCatalogo = defineStore('catalogo', () => {
  const datos = shallowRef<PaginaPlayeras>()
  const cargando = ref(false)
  const fallo = shallowRef<Fallo>()
  const guardadas = shallowRef<Guardado<ResumenPlayera>[]>()
  let ultima = 0

  async function cargar(filtros: FiltrosCatalogo) {
    const peticion = ++ultima
    cargando.value = true
    fallo.value = undefined
    const r = await listarPlayeras(crearClienteApi(), filtros)
    if (peticion !== ultima) return // llegó tarde: ya hay otra búsqueda
    if (r.ok) {
      datos.value = r.data
      guardadas.value = undefined
      void guardarResumenes(r.data.elementos)
    } else {
      const copia = sinServidor(r) ? await leerResumenes() : []
      if (peticion !== ultima) return
      guardadas.value = copia.length ? copia : undefined
      if (!copia.length) fallo.value = r // lo ya mostrado se conserva
    }
    cargando.value = false
  }

  return { datos, guardadas, cargando, fallo, cargar }
})
