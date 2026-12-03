<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { crearClienteApi } from '@/compartido/api'
import { obtenerPlayera, type Playera } from '@/entidades/producto'
import { SelectorVariante, imagenesDeColor, motivoSinCompra } from '@/funcionalidades/elegir-variante'
import GaleriaPlayera from './GaleriaPlayera.vue'

const ruta = useRoute()
const enrutador = useRouter()
const playera = shallowRef<Playera>()
const fallo = ref(false)
// La variante elegida es estado local (plan, D1).
const color = ref('')
const talla = ref('')
let ultima = 0

async function cargar() {
  const slug = String(ruta.params.slug)
  const peticion = ++ultima
  playera.value = undefined
  fallo.value = false
  const r = await obtenerPlayera(crearClienteApi(), slug)
  if (peticion !== ultima || ruta.params.slug !== slug) return
  if (r.ok) {
    color.value = r.data.colores[0]?.nombre ?? ''
    talla.value = ''
    playera.value = r.data
  } else if (r.estado === 404) {
    // Se conserva la dirección y se pinta la página de no encontrado de la app.
    void enrutador.replace({ name: 'no-encontrada', params: { rutaNoEncontrada: ruta.path.slice(1).split('/') } })
  } else fallo.value = true
}
watch(() => ruta.params.slug, () => { if (ruta.name === 'detalle-producto') void cargar() }, { immediate: true })

const motivo = computed(() => playera.value && motivoSinCompra(playera.value, color.value, talla.value))
const boton = 'min-h-11 cursor-not-allowed rounded border border-borde px-4 py-2 font-semibold text-texto-secundario'
</script>

<template>
  <main class="mx-auto max-w-5xl px-4 py-8 text-texto sm:px-6">
    <p class="mb-4">
      <RouterLink :to="{ name: 'catalogo' }">
        Volver al catálogo
      </RouterLink>
    </p>
    <div
      v-if="fallo"
      role="alert"
    >
      <p><span aria-hidden="true">⚠ </span>No pudimos cargar la playera.</p>
      <button
        type="button"
        class="mt-2 min-h-11 rounded border border-borde px-3 py-1"
        @click="cargar"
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
        <h1 class="text-3xl">
          {{ playera.nombre }}
        </h1>
        <p v-if="playera.descripcion">
          {{ playera.descripcion }}
        </p>
        <SelectorVariante
          v-model:color="color"
          v-model:talla="talla"
          :playera="playera"
        />
        <!-- Compra pendiente de HU-24 (carrito) y HU-27 (checkout). -->
        <div class="flex flex-wrap gap-3">
          <button
            type="button"
            disabled
            aria-describedby="motivo-compra"
            :class="boton"
          >
            Agregar al carrito
          </button>
          <button
            type="button"
            disabled
            aria-describedby="motivo-compra"
            :class="boton"
          >
            Comprar ahora
          </button>
        </div>
        <p
          id="motivo-compra"
          aria-live="polite"
          class="text-sm text-texto-secundario"
        >
          {{ motivo }} La compra estará disponible próximamente.
        </p>
      </div>
    </article>
  </main>
</template>
