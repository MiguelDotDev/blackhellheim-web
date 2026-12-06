<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { formatearFecha } from '@/compartido/lib'
import { useSesion } from '@/entidades/sesion'
import { describirFalloResena, listarResenas, obtenerMiResena, borrarMiResena, TAMANO, type MiResena, type PaginaResenas } from '../api/resenas'
import FormularioResena from './FormularioResena.vue'

const props = defineProps<{ slug: string }>()
const sesion = useSesion()
const ruta = useRoute()
const sinRed = ref(!navigator.onLine)

const datos = shallowRef<PaginaResenas>()
const pagina = ref(1)
const cargando = ref(false)
const falloLista = ref('')
const paginas = computed(() => Math.max(1, Math.ceil((datos.value?.total ?? 0) / TAMANO)))
/** Las respuestas de consultas anteriores se ignoran. */
let version = 0
async function cargar(cual = pagina.value) {
  const mia = ++version
  cargando.value = true
  falloLista.value = ''
  const r = await listarResenas(props.slug, cual)
  if (mia !== version) return
  cargando.value = false
  if (!r.ok) return void (falloLista.value = describirFalloResena(r))
  // Si ocultaron reseñas mientras se leía, la página pedida puede haber dejado de existir.
  const ultima = Math.max(1, Math.ceil(r.data.total / TAMANO))
  if (cual > ultima) return cargar(ultima)
  datos.value = r.data
  pagina.value = cual
}
function ir(cual: number) {
  if (!cargando.value && !sinRed.value && cual >= 1 && cual <= paginas.value) void cargar(cual)
}

/** `undefined`: aún no se sabe (no se ofrece formulario, que pisaría una reseña existente); `null`: no hay. */
const propia = shallowRef<MiResena | null>()
const falloPropia = ref('')
const editando = ref(false)
const sinCompra = ref(false)
const borrando = ref(false)
const aviso = ref('')
const falloBorrar = ref('')
let versionPropia = 0
async function cargarPropia() {
  const mia = ++versionPropia
  falloPropia.value = ''
  if (!sesion.activa) return
  const r = await obtenerMiResena(sesion, props.slug)
  if (mia !== versionPropia) return
  if (r.ok) propia.value = r.data
  else if (r.estado === 404) propia.value = null
  else falloPropia.value = describirFalloResena(r)
}
watch(
  () => sesion.activa,
  () => {
    propia.value = undefined
    editando.value = sinCompra.value = false
    aviso.value = falloBorrar.value = ''
    void cargarPropia()
  },
  { immediate: true },
)
void cargar()

const titulo = useTemplateRef('titulo')
const botonEditar = useTemplateRef('botonEditar')
async function cancelar() {
  editando.value = false
  await nextTick()
  botonEditar.value?.focus()
}
function reintentar(consulta: () => Promise<void>) {
  titulo.value?.focus()
  void consulta()
}

async function trasCambio(mensaje: string) {
  titulo.value?.focus()
  editando.value = false
  aviso.value = mensaje
  propia.value = undefined
  await Promise.all([cargarPropia(), cargar(1)])
}
function rechazarPorCompra() {
  titulo.value?.focus()
  sinCompra.value = true
  editando.value = false
}
async function borrar() {
  if (borrando.value || !window.confirm('¿Borrar tu reseña? No se puede deshacer.')) return
  borrando.value = true
  aviso.value = falloBorrar.value = ''
  const r = await borrarMiResena(sesion, props.slug)
  borrando.value = false
  if (!r.ok) return void (falloBorrar.value = describirFalloResena(r))
  await trasCambio('Borraste tu reseña.')
}

const perderRed = () => (sinRed.value = true)
function volverRed() {
  sinRed.value = false
  if (falloLista.value) void cargar()
  if (falloPropia.value) void cargarPropia()
}
window.addEventListener('offline', perderRed)
window.addEventListener('online', volverRed)
onBeforeUnmount(() => {
  window.removeEventListener('offline', perderRed)
  window.removeEventListener('online', volverRed)
})
const boton = 'min-h-11 rounded border border-borde px-4 py-2 text-texto hover:border-texto-secundario disabled:opacity-60 aria-disabled:opacity-60'
</script>

<template>
  <section
    aria-labelledby="titulo-resenas"
    class="mt-10 flex flex-col gap-4 border-t border-borde pt-6"
  >
    <h2
      id="titulo-resenas"
      ref="titulo"
      tabindex="-1"
      class="text-2xl"
    >
      Reseñas
    </h2>
    <p
      v-if="sinRed"
      class="rounded border border-aviso p-3"
    >
      <span aria-hidden="true">⚠ </span>Sin conexión: no se pueden escribir, borrar ni paginar reseñas.
    </p>

    <div
      v-if="datos"
      data-resumen
    >
      <template v-if="datos.resumen.total">
        <p>
          <span class="text-2xl font-semibold">{{ Number(datos.resumen.promedio).toFixed(1) }} de 5</span>
          · {{ datos.resumen.total }} {{ datos.resumen.total === 1 ? 'reseña' : 'reseñas' }}
        </p>
        <ul
          data-distribucion
          aria-label="Distribución de calificaciones"
          class="text-sm text-texto-secundario"
        >
          <li
            v-for="d in [...datos.resumen.distribucion].sort((a, b) => b.estrellas - a.estrellas)"
            :key="d.estrellas"
          >
            {{ d.estrellas }} {{ d.estrellas === 1 ? 'estrella' : 'estrellas' }}: {{ d.total }}
          </li>
        </ul>
      </template>
      <p v-else>
        Aún no hay reseñas de esta playera.
      </p>
    </div>

    <p
      role="status"
      class="min-h-6"
    >
      {{ aviso }}
    </p>
    <p v-if="!sesion.activa">
      <RouterLink
        data-acceso
        class="inline-flex min-h-11 items-center"
        :to="{ name: 'acceso', query: { destino: ruta.fullPath } }"
      >
        Inicia sesión para escribir una reseña
      </RouterLink>
    </p>
    <template v-else>
      <div
        v-if="falloPropia"
        role="alert"
        class="rounded border border-error p-3"
      >
        <p><span aria-hidden="true">⚠ </span>No pudimos consultar tu reseña. {{ falloPropia }}</p>
        <button
          type="button"
          data-reintentar-mia
          :disabled="sinRed"
          :class="boton"
          @click="reintentar(cargarPropia)"
        >
          Reintentar
        </button>
      </div>
      <p
        v-if="sinCompra"
        role="alert"
        class="rounded border border-aviso p-3"
      >
        Solo puedes reseñar un diseño que hayas comprado y pagado.
      </p>
      <div
        v-if="propia && !editando"
        data-mia
        class="rounded border border-borde bg-tarjeta p-3"
      >
        <h3 class="text-xl">
          Mi reseña
        </h3>
        <p
          v-if="propia.oculta"
          class="my-2 rounded border border-aviso p-2"
        >
          <span aria-hidden="true">⚠ </span>Tu reseña está oculta por la administración: nadie más la ve.
        </p>
        <p>{{ propia.estrellas }} de 5 estrellas</p>
        <p
          v-if="propia.comentario"
          class="whitespace-pre-line break-words"
        >
          {{ propia.comentario }}
        </p>
        <p
          v-if="falloBorrar"
          role="alert"
        >
          <span aria-hidden="true">⚠ </span>{{ falloBorrar }}
        </p>
        <div class="mt-2 flex gap-3">
          <button
            v-if="!sinCompra"
            ref="botonEditar"
            type="button"
            data-editar
            :disabled="sinRed || borrando"
            :class="boton"
            @click="editando = true; aviso = ''"
          >
            Editar
          </button>
          <button
            type="button"
            data-borrar
            :disabled="sinRed || borrando"
            :class="boton"
            @click="borrar"
          >
            Borrar
          </button>
        </div>
      </div>
      <FormularioResena
        v-else-if="propia !== undefined && !sinCompra"
        :slug="slug"
        :inicial="propia"
        :sin-red="sinRed"
        @guardada="trasCambio('Tu reseña se guardó.')"
        @sin-compra="rechazarPorCompra"
        @cancelar="cancelar"
      />
    </template>

    <div
      v-if="falloLista"
      role="alert"
      class="rounded border border-error p-3"
    >
      <p><span aria-hidden="true">⚠ </span>No pudimos cargar las reseñas. {{ falloLista }}</p>
      <button
        type="button"
        data-reintentar
        :disabled="sinRed"
        :class="boton"
        @click="reintentar(cargar)"
      >
        Reintentar
      </button>
    </div>
    <p
      v-else-if="cargando && !datos"
      role="status"
    >
      Cargando reseñas…
    </p>
    <ul
      v-if="datos?.elementos.length"
      aria-label="Lista de reseñas"
      class="flex flex-col gap-3"
    >
      <li
        v-for="(r, i) in datos.elementos"
        :key="i"
        data-resena
        class="rounded border border-borde bg-tarjeta p-3"
      >
        <p class="break-words font-semibold">
          {{ r.autora }}
        </p>
        <p class="text-sm text-texto-secundario">
          {{ r.estrellas }} de 5 estrellas · {{ formatearFecha(r.creadaUtc) }}
        </p>
        <p
          v-if="r.comentario"
          class="whitespace-pre-line break-words"
        >
          {{ r.comentario }}
        </p>
      </li>
    </ul>
    <nav
      v-if="paginas > 1"
      aria-label="Páginas de reseñas"
      class="flex items-center gap-3"
    >
      <button
        type="button"
        data-anterior
        :aria-disabled="sinRed || pagina === 1"
        :class="boton"
        @click="ir(pagina - 1)"
      >
        Anterior
      </button>
      <span aria-live="polite">Página {{ pagina }} de {{ paginas }}</span>
      <button
        type="button"
        data-siguiente
        :aria-disabled="sinRed || pagina === paginas"
        :class="boton"
        @click="ir(pagina + 1)"
      >
        Siguiente
      </button>
    </nav>
  </section>
</template>
