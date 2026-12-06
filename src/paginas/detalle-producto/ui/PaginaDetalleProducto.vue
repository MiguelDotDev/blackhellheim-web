<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { crearClienteApi, sinServidor } from '@/compartido/api'
import { formatearFecha } from '@/compartido/lib'
import { useCarrito } from '@/entidades/carrito'
import { guardarFicha, leerFicha, obtenerPlayera, olvidarPlayera, type Playera } from '@/entidades/producto'
import { BotonDeseo } from '@/funcionalidades/lista-deseos'
import { BloqueResenas } from '@/funcionalidades/resenas'
import { SelectorVariante, buscarVariante, imagenesDeColor, motivoSinCompra } from '@/funcionalidades/elegir-variante'
import GaleriaPlayera from './GaleriaPlayera.vue'

const ruta = useRoute()
const enrutador = useRouter()
const playera = shallowRef<Playera>()
const fallo = ref<'sin-copia' | 'otro'>()
/** Con valor: lo que se ve es la copia guardada en ese momento, no el dato actual. */
const guardadoEn = ref<number>()
// La variante elegida es estado local (plan, D1).
const color = ref('')
const talla = ref('')
let ultima = 0

async function cargar() {
  const slug = String(ruta.params.slug)
  const peticion = ++ultima
  playera.value = undefined
  fallo.value = undefined
  guardadoEn.value = undefined
  const vigente = () => peticion === ultima && ruta.params.slug === slug
  const mostrar = (p: Playera) => {
    color.value = p.colores[0]?.nombre ?? ''
    talla.value = ''
    playera.value = p
  }
  const r = await obtenerPlayera(crearClienteApi(), slug)
  if (!vigente()) return
  if (r.ok) {
    mostrar(r.data)
    void guardarFicha(r.data)
  } else if (r.estado === 404) {
    void olvidarPlayera(slug)
    // Se conserva la dirección y se pinta la página de no encontrado de la app.
    void enrutador.replace({ name: 'no-encontrada', params: { rutaNoEncontrada: ruta.path.slice(1).split('/') } })
  } else if (sinServidor(r)) {
    const copia = await leerFicha(slug)
    if (!vigente()) return
    if (!copia) fallo.value = 'sin-copia'
    else {
      guardadoEn.value = copia.guardadoEn
      mostrar(copia.dato)
    }
  } else fallo.value = 'otro'
}
const volver = useTemplateRef('volver')
/** El botón desaparece al consultar: el foco va al enlace que siempre está. */
function reintentar() {
  volver.value?.querySelector('a')?.focus()
  void cargar()
}
function alVolverLaRed() {
  if (ruta.name === 'detalle-producto' && (guardadoEn.value !== undefined || fallo.value)) void cargar()
}
window.addEventListener('online', alVolverLaRed)
onBeforeUnmount(() => window.removeEventListener('online', alVolverLaRed))
watch(() => ruta.params.slug, () => { if (ruta.name === 'detalle-producto') void cargar() }, { immediate: true })

const motivo = computed(() => {
  if (guardadoEn.value !== undefined) return 'Sin datos actuales no se puede agregar al carrito ni comprar: necesitas conexión.'
  return playera.value && motivoSinCompra(playera.value, color.value, talla.value)
})
const apagado = 'min-h-11 flex-1 sm:flex-none cursor-not-allowed rounded border border-borde px-4 py-2 font-semibold text-texto-secundario'
const encendido = 'min-h-11 flex-1 sm:flex-none rounded bg-primario px-4 py-2 font-semibold text-sobre-primario hover:bg-primario-hover'

const carrito = useCarrito()
const agregando = ref(false)
const resultado = ref<{ ok: boolean; mensaje: string; enlace?: boolean }>()
watch([color, talla, playera], () => (resultado.value = undefined))

/** El motivo ya está a la vista: se vacía y se repone para que el lector lo anuncie otra vez, sin duplicarlo. */
const repitiendo = ref(false)
function repetirMotivo() {
  resultado.value = undefined
  repitiendo.value = true
  setTimeout(() => (repitiendo.value = false), 100)
}

/** true si la variante elegida quedó en el carrito. */
async function agregar() {
  const p = playera.value
  if (!p || agregando.value) return false
  const variante = buscarVariante(p, color.value, talla.value)
  if (motivo.value || !variante) {
    repetirMotivo()
    return false
  }
  agregando.value = true
  resultado.value = undefined
  const elegida = `${p.nombre}, ${variante.color}, talla ${variante.talla}`
  const r = await carrito.agregar({ disenoSlug: p.slug, varianteId: variante.varianteId, nombre: p.nombre, color: variante.color, talla: variante.talla })
  agregando.value = false
  resultado.value = r.ok ? { ok: true, mensaje: `Agregaste ${elegida} al carrito.`, enlace: true } : r
  return r.ok
}
/** Sin sesión, la guardia de `/checkout` pasa por el acceso y regresa. */
async function comprar() {
  if (await agregar()) await enrutador.push({ name: 'checkout' })
}
</script>

<template>
  <main class="mx-auto max-w-5xl px-4 py-8 text-texto sm:px-6">
    <p
      ref="volver"
      class="mb-4"
    >
      <RouterLink
        :to="{ name: 'catalogo' }"
        class="inline-flex min-h-11 items-center"
      >
        Volver al catálogo
      </RouterLink>
    </p>
    <div
      v-if="fallo"
      role="alert"
    >
      <p><span aria-hidden="true">⚠ </span>No pudimos cargar la playera.</p>
      <p v-if="fallo === 'sin-copia'">
        Esta ficha no está guardada en este dispositivo: conéctate para verla o revisa
        <RouterLink :to="{ name: 'catalogo' }">
          el catálogo
        </RouterLink>.
      </p>
      <button
        type="button"
        class="mt-2 min-h-11 rounded border border-borde px-3 py-1"
        @click="reintentar"
      >
        Reintentar
      </button>
    </div>
    <div
      v-else-if="!playera"
      data-esqueleto
      class="grid gap-6 md:grid-cols-2"
    >
      <p
        role="status"
        class="sr-only"
      >
        Cargando playera…
      </p>
      <div class="aspect-square animate-pulse rounded bg-tarjeta motion-reduce:animate-none" />
      <div class="h-64 animate-pulse rounded bg-tarjeta motion-reduce:animate-none" />
    </div>
    <article
      v-else
      class="grid gap-6 md:grid-cols-2"
    >
      <GaleriaPlayera
        :imagenes="imagenesDeColor(playera, color)"
        :titulo="color ? `${playera.nombre}, color ${color}` : playera.nombre"
      />
      <div class="flex flex-col gap-4">
        <div class="flex items-start justify-between gap-3">
          <h1 class="text-3xl">
            {{ playera.nombre }}
          </h1>
          <BotonDeseo
            :slug="playera.slug"
            :nombre="playera.nombre"
            :deshabilitado="guardadoEn !== undefined"
          />
        </div>
        <div
          v-if="guardadoEn !== undefined"
          role="status"
          data-guardado
          class="rounded border border-aviso p-3"
        >
          <p><span aria-hidden="true">⚠ </span>Datos guardados, no actuales. Guardado el {{ formatearFecha(guardadoEn) }}</p>
          <p>El precio y la disponibilidad pueden haber cambiado.</p>
          <button
            type="button"
            class="mt-2 min-h-11 rounded border border-borde px-3 py-1"
            @click="reintentar"
          >
            Reintentar
          </button>
        </div>
        <p v-if="playera.descripcion">
          {{ playera.descripcion }}
        </p>
        <SelectorVariante
          v-model:color="color"
          v-model:talla="talla"
          :playera="playera"
          :guardado="guardadoEn !== undefined"
        />
        <div class="flex flex-wrap gap-3">
          <!-- aria-disabled y no disabled: al pulsarlo dice qué falta. -->
          <button
            type="button"
            data-agregar
            :aria-disabled="Boolean(motivo)"
            :aria-busy="agregando"
            aria-describedby="motivo-compra"
            :class="motivo ? apagado : encendido"
            @click="agregar"
          >
            Agregar al carrito
          </button>
          <button
            type="button"
            data-comprar
            :aria-disabled="Boolean(motivo)"
            :aria-busy="agregando"
            aria-describedby="motivo-compra"
            :class="motivo ? apagado : encendido"
            @click="comprar"
          >
            Comprar ahora
          </button>
        </div>
        <p
          id="motivo-compra"
          aria-live="polite"
          class="text-sm text-texto-secundario"
        >
          {{ repitiendo ? '' : motivo }}
        </p>
        <p
          data-resultado
          role="status"
        >
          <template v-if="resultado?.ok">
            {{ resultado.mensaje }}
            <RouterLink
              v-if="resultado.enlace"
              :to="{ name: 'carrito' }"
            >
              Ver carrito
            </RouterLink>
          </template>
        </p>
        <p
          v-if="resultado && !resultado.ok"
          role="alert"
          class="rounded border border-error p-3"
        >
          <span aria-hidden="true">⚠ </span>{{ resultado.mensaje }}
        </p>
      </div>
    </article>
    <BloqueResenas
      v-if="playera"
      :key="playera.slug"
      :slug="playera.slug"
    />
  </main>
</template>
