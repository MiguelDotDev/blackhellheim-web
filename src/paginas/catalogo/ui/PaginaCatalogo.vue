<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, useTemplateRef, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { sinServidor } from '@/compartido/api'
import { BannerMarca } from '@/compartido/ui'
import { TarjetaPlayera } from '@/entidades/producto'
import { BotonDeseo } from '@/funcionalidades/lista-deseos'
import { CAMPOS, filtrosDeConsulta } from '../modelo/filtros'
import { useCatalogo } from '../modelo/useCatalogo'

const ruta = useRoute()
const enrutador = useRouter()
const catalogo = useCatalogo()
const formulario = reactive<Record<(typeof CAMPOS)[number], string | number>>({ texto: '', color: '', talla: '', precioMin: '', precioMax: '', orden: '' })
const filtros = computed(() => filtrosDeConsulta(ruta.query))

watch(() => ruta.query, () => {
  if (ruta.name !== 'catalogo') return
  for (const campo of CAMPOS) formulario[campo] = filtros.value[campo] ?? ''
  void catalogo.cargar(filtros.value)
}, { immediate: true })

const reintentar = () => catalogo.cargar(filtros.value)
const titulo = useTemplateRef('titulo')
function reintentarAMano() {
  titulo.value?.focus() // el botón desaparece o se deshabilita al consultar
  void reintentar()
}
function alVolverLaRed() {
  if (catalogo.guardadas || catalogo.fallo) void reintentar()
}
window.addEventListener('online', alVolverLaRed)
onBeforeUnmount(() => window.removeEventListener('online', alVolverLaRed))
/** Aplicar filtros vuelve a la primera página. */
function aplicar() {
  const query = Object.fromEntries(CAMPOS.map((c) => [c, String(formulario[c]).trim()]).filter(([, v]) => v))
  void enrutador.push({ name: 'catalogo', query })
}

const pagina = computed(() => catalogo.datos?.pagina ?? 1)
const totalPaginas = computed(() => (catalogo.datos ? Math.max(1, Math.ceil(catalogo.datos.total / catalogo.datos.tamano)) : 1))
const enPagina = (n: number) => ({ name: 'catalogo', query: { ...ruta.query, pagina: String(n) } })
const mensajes = computed(() => Object.values(catalogo.fallo?.errores ?? {}).flat())

const campo = 'min-h-11 w-full rounded border border-borde bg-fondo px-3 py-2 text-texto'
</script>

<template>
  <main class="mx-auto max-w-5xl px-4 py-8 text-texto sm:px-6">
    <BannerMarca
      variante="cabecera"
      tono="violeta"
      class="mb-6"
    >
      <h1
        ref="titulo"
        tabindex="-1"
        class="text-3xl"
      >
        Catálogo
      </h1>
      <p class="mt-1 text-sm text-texto-secundario">
        Diseños oscuros, uno por uno.
      </p>
    </BannerMarca>
    <p
      v-if="ruta.query.aviso === 'carrito-vacio'"
      data-aviso
      role="status"
      class="mb-4 rounded border border-borde p-3"
    >
      Tu carrito está vacío: elige una playera antes de ir al checkout.
    </p>
    <div
      v-if="catalogo.guardadas"
      role="status"
      data-guardado
      class="mb-6 rounded border border-aviso p-3"
    >
      <p><span aria-hidden="true">⚠ </span>No pudimos obtener el catálogo actual: estos son datos guardados en este dispositivo. Los precios y la disponibilidad pueden haber cambiado.</p>
      <p class="text-sm text-texto-secundario">
        Se muestran las playeras vistas antes, sin filtros ni paginación.
      </p>
      <button
        type="button"
        :disabled="catalogo.cargando"
        class="mt-2 min-h-11 rounded border border-borde px-3 py-1"
        @click="reintentarAMano"
      >
        Reintentar
      </button>
    </div>
    <ul
      v-if="catalogo.guardadas"
      class="grid grid-cols-2 gap-4 sm:grid-cols-3"
    >
      <li
        v-for="g in catalogo.guardadas"
        :key="g.id"
        class="relative"
      >
        <TarjetaPlayera
          :playera="g.dato"
          :guardado-en="g.guardadoEn"
        />
        <BotonDeseo
          :slug="g.dato.slug"
          :nombre="g.dato.nombre"
          deshabilitado
          class="absolute top-4 right-4"
        />
      </li>
    </ul>
    <form
      v-if="!catalogo.guardadas"
      role="search"
      aria-label="Filtros del catálogo"
      class="mb-6 grid grid-cols-2 gap-3 rounded border border-borde bg-tarjeta p-3 sm:grid-cols-3"
      @submit.prevent="aplicar"
    >
      <label class="col-span-2 flex flex-col gap-1 text-sm sm:col-span-1">Buscar
        <input
          v-model="formulario.texto"
          name="texto"
          type="search"
          :class="campo"
        >
      </label>
      <label class="flex flex-col gap-1 text-sm">Color
        <input
          v-model="formulario.color"
          name="color"
          :class="campo"
        >
      </label>
      <label class="flex flex-col gap-1 text-sm">Talla
        <input
          v-model="formulario.talla"
          name="talla"
          :class="campo"
        >
      </label>
      <label class="flex flex-col gap-1 text-sm">Precio mínimo (MXN)
        <input
          v-model="formulario.precioMin"
          name="precioMin"
          type="number"
          min="0"
          step="any"
          :class="campo"
        >
      </label>
      <label class="flex flex-col gap-1 text-sm">Precio máximo (MXN)
        <input
          v-model="formulario.precioMax"
          name="precioMax"
          type="number"
          min="0"
          step="any"
          :class="campo"
        >
      </label>
      <label class="col-span-2 flex flex-col gap-1 text-sm sm:col-span-1">Ordenar por
        <select
          v-model="formulario.orden"
          name="orden"
          :class="campo"
        >
          <option value="">Predeterminado</option>
          <option value="novedad">Novedad</option>
          <option value="precio_asc">Precio: menor a mayor</option>
          <option value="precio_desc">Precio: mayor a menor</option>
          <option value="nombre">Nombre</option>
        </select>
      </label>
      <div class="col-span-2 flex flex-wrap items-center gap-4 sm:col-span-3">
        <button
          type="submit"
          class="min-h-11 rounded bg-primario px-4 py-2 font-semibold text-sobre-primario hover:bg-primario-hover"
        >
          Aplicar filtros
        </button>
        <RouterLink
          :to="{ name: 'catalogo' }"
          class="inline-flex min-h-11 items-center"
        >
          Quitar filtros
        </RouterLink>
      </div>
    </form>

    <div
      v-if="catalogo.fallo"
      role="alert"
      class="mb-4 rounded border border-error p-3"
    >
      <p><span aria-hidden="true">⚠ </span>{{ mensajes.length ? 'Revisa los filtros.' : 'No pudimos cargar el catálogo.' }}</p>
      <p v-if="sinServidor(catalogo.fallo) && !catalogo.datos">
        Además, no hay playeras guardadas en este dispositivo: conéctate para verlas.
      </p>
      <ul v-if="mensajes.length">
        <li
          v-for="m in mensajes"
          :key="m"
        >
          {{ m }}
        </li>
      </ul>
      <button
        v-else
        type="button"
        class="mt-2 min-h-11 rounded border border-borde px-3 py-1"
        @click="reintentarAMano"
      >
        Reintentar
      </button>
    </div>

    <p
      role="status"
      class="sr-only"
    >
      {{ catalogo.cargando ? 'Cargando catálogo…' : catalogo.datos && !catalogo.fallo && !catalogo.guardadas ? `Playeras encontradas: ${catalogo.datos.total}` : '' }}
    </p>

    <ul
      v-if="catalogo.cargando && !catalogo.datos && !catalogo.guardadas"
      aria-hidden="true"
      data-esqueleto
      class="grid grid-cols-2 gap-4 sm:grid-cols-3"
    >
      <li
        v-for="n in 6"
        :key="n"
        class="aspect-[3/4] animate-pulse rounded bg-tarjeta motion-reduce:animate-none"
      />
    </ul>
    <template v-else-if="catalogo.datos && !catalogo.guardadas">
      <p v-if="!catalogo.datos.elementos.length">
        No hay playeras que coincidan.
      </p>
      <ul
        v-else
        :aria-busy="catalogo.cargando"
        class="grid grid-cols-2 gap-4 sm:grid-cols-3"
      >
        <li
          v-for="p in catalogo.datos.elementos"
          :key="p.slug"
          class="relative"
        >
          <TarjetaPlayera :playera="p" />
          <!-- Hermano de la tarjeta, no dentro: la tarjeta entera es un enlace. -->
          <BotonDeseo
            :slug="p.slug"
            :nombre="p.nombre"
            class="absolute top-4 right-4"
          />
        </li>
      </ul>
      <nav
        v-if="pagina > 1 || totalPaginas > 1"
        aria-label="Paginación"
        class="mt-6 flex items-center justify-center gap-4"
      >
        <RouterLink
          v-if="pagina > 1"
          :to="enPagina(pagina - 1)"
          rel="prev"
          class="inline-flex min-h-11 items-center"
        >
          Anterior
        </RouterLink>
        <span>Página {{ pagina }} de {{ totalPaginas }}</span>
        <RouterLink
          v-if="pagina < totalPaginas"
          :to="enPagina(pagina + 1)"
          rel="next"
          class="inline-flex min-h-11 items-center"
        >
          Siguiente
        </RouterLink>
      </nav>
    </template>
  </main>
</template>
