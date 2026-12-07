<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, reactive, ref, useTemplateRef, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { sinServidor } from '@/compartido/api'
import { BannerMarca, IconoMarca } from '@/compartido/ui'
import { TarjetaPlayera } from '@/entidades/producto'
import { BotonDeseo } from '@/funcionalidades/lista-deseos'
import { CAMPOS, filtrosDeConsulta } from '../modelo/filtros'
import { useCatalogo } from '../modelo/useCatalogo'
import AgregarRapido from './AgregarRapido.vue'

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
/** Panel de filtros: cerrado al entrar; los filtros activos se ven siempre como chips. */
const abierto = ref(false)
const botonFiltros = useTemplateRef('botonFiltros')
async function cerrarFiltros() {
  abierto.value = false
  await nextTick()
  botonFiltros.value?.focus()
}
/** Aplicar filtros vuelve a la primera página. */
function aplicar() {
  const query = Object.fromEntries(CAMPOS.map((c) => [c, String(formulario[c]).trim()]).filter(([, v]) => v))
  void enrutador.push({ name: 'catalogo', query })
  void cerrarFiltros()
}
/** Ordenar vive fuera del panel y se aplica al elegir; conserva el resto de la dirección. */
function ordenar(e: Event) {
  const orden = (e.target as HTMLSelectElement).value
  const query = sinClaves('orden')
  void enrutador.push({ name: 'catalogo', query: orden ? { ...query, orden } : query })
}
/** La dirección actual sin la página ni las claves dadas. */
const sinClaves = (...claves: string[]) => Object.fromEntries(Object.entries(ruta.query).filter(([k]) => k !== 'pagina' && !claves.includes(k)))
const quitando = (clave: string) => ({ name: 'catalogo', query: sinClaves(clave) })
const etiquetaPrecio = (n: number) => String(n)
/** Búsqueda y filtros aplicados, cada uno quitable por sí solo. */
const chips = computed(() => {
  const f = filtros.value
  const lista: { clave: string; texto: string; aria: string }[] = []
  if (f.texto) lista.push({ clave: 'texto', texto: `Búsqueda: ${f.texto}`, aria: `Quitar búsqueda: ${f.texto}` })
  if (f.color) lista.push({ clave: 'color', texto: `Color: ${f.color}`, aria: `Quitar filtro Color: ${f.color}` })
  if (f.talla) lista.push({ clave: 'talla', texto: `Talla: ${f.talla}`, aria: `Quitar filtro Talla: ${f.talla}` })
  if (f.precioMin !== undefined) lista.push({ clave: 'precioMin', texto: `Precio mínimo: ${etiquetaPrecio(f.precioMin)}`, aria: `Quitar filtro Precio mínimo: ${etiquetaPrecio(f.precioMin)}` })
  if (f.precioMax !== undefined) lista.push({ clave: 'precioMax', texto: `Precio máximo: ${etiquetaPrecio(f.precioMax)}`, aria: `Quitar filtro Precio máximo: ${etiquetaPrecio(f.precioMax)}` })
  return lista
})
const nActivos = computed(() => chips.value.filter((c) => c.clave !== 'texto').length)

/** Arranque en frío del API: si la primera carga tarda, se explica y se ofrece reintentar. */
const lento = ref(false)
let reloj: ReturnType<typeof setTimeout> | undefined
watch(() => catalogo.cargando && !catalogo.datos, (esperando) => {
  clearTimeout(reloj)
  lento.value = false
  if (esperando) reloj = setTimeout(() => (lento.value = true), 4000)
}, { immediate: true })
onBeforeUnmount(() => clearTimeout(reloj))

const pagina = computed(() => catalogo.datos?.pagina ?? 1)
const totalPaginas = computed(() => (catalogo.datos ? Math.max(1, Math.ceil(catalogo.datos.total / catalogo.datos.tamano)) : 1))
const enPagina = (n: number) => ({ name: 'catalogo', query: { ...ruta.query, pagina: String(n) } })
const mensajes = computed(() => Object.values(catalogo.fallo?.errores ?? {}).flat())

const campo = 'min-h-11 w-full rounded border border-borde bg-fondo px-3 py-2 text-texto'
const rejilla = 'grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4'
</script>

<template>
  <main class="mx-auto max-w-6xl px-4 py-6 text-texto sm:px-6 md:py-8">
    <BannerMarca
      variante="cabecera"
      tono="violeta"
      class="mb-5"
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
      :class="rejilla"
    >
      <li
        v-for="g in catalogo.guardadas"
        :key="g.id"
        class="relative flex flex-col"
      >
        <TarjetaPlayera
          :playera="g.dato"
          :guardado-en="g.guardadoEn"
          class="flex-1 rounded-b-none border-b-0"
        />
        <div class="bh-pie-tarjeta">
          <AgregarRapido
            :resumen="g.dato"
            solo-enlace
          />
        </div>
        <BotonDeseo
          :slug="g.dato.slug"
          :nombre="g.dato.nombre"
          deshabilitado
          class="absolute top-4 right-4"
        />
      </li>
    </ul>

    <template v-if="!catalogo.guardadas">
      <div class="mb-3 flex flex-wrap items-center gap-2">
        <button
          ref="botonFiltros"
          type="button"
          aria-controls="panel-filtros"
          :aria-expanded="abierto"
          class="bh-boton-filtros inline-flex min-h-11 items-center gap-2 rounded border border-borde px-4 py-2 font-semibold"
          @click="abierto = !abierto"
        >
          <IconoMarca
            nombre="filtros"
            class="size-5"
          />
          Filtros
          <span
            v-if="nActivos"
            class="bh-insignia-filtros"
          >{{ nActivos }}</span>
        </button>
        <label class="ml-auto flex items-center gap-2 text-sm">
          <span class="text-texto-secundario">Ordenar por</span>
          <select
            name="orden"
            :value="formulario.orden"
            class="min-h-11 rounded border border-borde bg-fondo px-2 text-texto"
            @change="ordenar"
          >
            <option value="">Predeterminado</option>
            <option value="novedad">Novedad</option>
            <option value="precio_asc">Precio: menor a mayor</option>
            <option value="precio_desc">Precio: mayor a menor</option>
            <option value="nombre">Nombre</option>
          </select>
        </label>
      </div>

      <div
        v-if="chips.length"
        data-chips
        class="mb-3 flex flex-wrap items-center gap-2"
      >
        <RouterLink
          v-for="c in chips"
          :key="c.clave"
          :to="quitando(c.clave)"
          :aria-label="c.aria"
          class="bh-chip min-h-11"
        >
          {{ c.texto }}
          <IconoMarca
            nombre="cerrar"
            class="size-3.5"
          />
        </RouterLink>
        <RouterLink
          :to="{ name: 'catalogo' }"
          class="inline-flex min-h-11 items-center px-1 text-sm"
        >
          Quitar filtros
        </RouterLink>
      </div>

      <div
        v-show="abierto"
        id="panel-filtros"
        class="bh-panel-entra mb-5"
        @keydown.esc="cerrarFiltros"
      >
        <form
          aria-label="Filtros del catálogo"
          class="grid grid-cols-2 gap-3 rounded border border-borde bg-tarjeta p-3 sm:grid-cols-4"
          @submit.prevent="aplicar"
        >
          <label class="col-span-1 flex flex-col gap-1 text-sm">Color
            <input
              v-model="formulario.color"
              name="color"
              :class="campo"
            >
          </label>
          <label class="col-span-1 flex flex-col gap-1 text-sm">Talla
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
          <div class="col-span-2 flex flex-wrap items-center gap-4 sm:col-span-4">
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
      </div>
    </template>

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

    <template v-if="catalogo.cargando && !catalogo.datos && !catalogo.guardadas">
      <div
        v-if="lento"
        data-despertando
        role="status"
        class="mb-4 flex flex-wrap items-center gap-3 rounded border border-borde bg-tarjeta p-3"
      >
        <p class="flex-1">
          <span aria-hidden="true">☾ </span>Despertando el servidor… puede tardar unos segundos la primera vez.
        </p>
        <button
          type="button"
          class="min-h-11 rounded border border-borde px-3 py-1"
          @click="reintentarAMano"
        >
          Reintentar
        </button>
      </div>
      <ul
        aria-hidden="true"
        data-esqueleto
        :class="rejilla"
      >
        <li
          v-for="n in 8"
          :key="n"
          class="aspect-[3/5] animate-pulse rounded bg-tarjeta motion-reduce:animate-none"
        />
      </ul>
    </template>
    <template v-else-if="catalogo.datos && !catalogo.guardadas">
      <div
        v-if="!catalogo.datos.elementos.length"
        data-sin-resultados
        class="bh-esquinas rounded border border-borde bg-tarjeta p-6 text-center"
      >
        <p class="mb-3 font-titulo text-lg uppercase tracking-wider">
          No hay playeras que coincidan.
        </p>
        <p class="mb-4 text-sm text-texto-secundario">
          Prueba con otra palabra o menos filtros.
        </p>
        <RouterLink
          :to="{ name: 'catalogo' }"
          class="inline-flex min-h-11 items-center"
        >
          Limpiar búsqueda y filtros
        </RouterLink>
      </div>
      <ul
        v-else
        :aria-busy="catalogo.cargando"
        :class="rejilla"
      >
        <li
          v-for="p in catalogo.datos.elementos"
          :key="p.slug"
          class="relative flex flex-col"
        >
          <TarjetaPlayera
            :playera="p"
            class="flex-1 rounded-b-none border-b-0"
          />
          <div class="bh-pie-tarjeta">
            <AgregarRapido :resumen="p" />
          </div>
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
