<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { crearClienteApi } from '@/compartido/api'
import { IconoMarca } from '@/compartido/ui'
import { useCarrito } from '@/entidades/carrito'
import { obtenerPlayera, type Playera, type ResumenPlayera } from '@/entidades/producto'
import { SelectorVariante, lineaDeCarrito, motivoSinCompra } from '@/funcionalidades/elegir-variante'

/**
 * Agregar desde la tarjeta con la misma lógica de la ficha: lee la ficha del diseño (mismo API), usa
 * `motivoSinCompra` y `carrito.agregar`. El listado no trae tallas ni variantes, por eso se consulta la ficha.
 * `soloEnlace`: sin datos actuales (copia guardada) solo se ofrece ir a la ficha.
 */
const props = defineProps<{ resumen: ResumenPlayera; soloEnlace?: boolean }>()
const carrito = useCarrito()
const id = useId()
const panelId = `rapido-${id}`
const boton = useTemplateRef('boton')

const playera = shallowRef<Playera>()
const cargando = ref(false)
const abierto = ref(false)
const color = ref('')
const talla = ref('')
const intento = ref(false)
const mensaje = ref<{ ok: boolean; texto: string }>()
const dialogo = useTemplateRef('dialogo')

// Modal: con el panel abierto la página de fondo no se desplaza; se restaura al cerrar o desmontar.
let desbordeAnterior: string | undefined
function soltarScroll() {
  if (desbordeAnterior === undefined) return
  document.body.style.overflow = desbordeAnterior
  desbordeAnterior = undefined
}
watch(abierto, async (v) => {
  if (!v) return soltarScroll()
  desbordeAnterior = document.body.style.overflow
  document.body.style.overflow = 'hidden'
  await nextTick()
  dialogo.value?.focus()
})
onBeforeUnmount(soltarScroll)

const motivo = computed(() => (playera.value && intento.value ? motivoSinCompra(playera.value, color.value, talla.value) : undefined))
const fichaEnlace = computed(() => `/catalogo/${encodeURIComponent(props.resumen.slug)}`)

async function pulsar() {
  if (cargando.value) return
  if (abierto.value) return void cerrar()
  mensaje.value = undefined
  if (!playera.value) {
    cargando.value = true
    const r = await obtenerPlayera(crearClienteApi(), props.resumen.slug)
    cargando.value = false
    if (!r.ok) return void (mensaje.value = { ok: false, texto: 'No pudimos cargar las opciones. Inténtalo de nuevo o elige en la ficha.' })
    playera.value = r.data
  }
  const p = playera.value
  const libres = p.variantes.filter((v) => v.disponible)
  if (!libres.length) return void (mensaje.value = { ok: false, texto: 'Esta playera no tiene tallas disponibles ahora.' })
  if (libres.length === 1) return void (await agregar(libres[0]!))
  color.value = p.colores[0]?.nombre ?? ''
  talla.value = ''
  intento.value = false
  abierto.value = true
}

async function agregar(v: Playera['variantes'][number]) {
  const p = playera.value!
  cargando.value = true
  const r = await carrito.agregar(lineaDeCarrito(p, v))
  cargando.value = false
  mensaje.value = r.ok ? { ok: true, texto: `Agregaste ${p.nombre}, ${v.color}, talla ${v.talla} al carrito.` } : { ok: false, texto: r.mensaje }
  if (r.ok) await cerrar()
}

async function confirmar() {
  const p = playera.value
  if (!p || cargando.value) return
  intento.value = true
  if (motivoSinCompra(p, color.value, talla.value)) return
  await agregar(p.variantes.find((v) => v.color === color.value && v.talla === talla.value)!)
}

/** Cierra el selector y devuelve el foco al botón que lo abrió. */
async function cerrar() {
  abierto.value = false
  await nextTick()
  boton.value?.focus()
}
</script>

<template>
  <RouterLink
    v-if="soloEnlace"
    :to="fichaEnlace"
    class="bh-rapido inline-flex min-h-11 w-full items-center justify-center rounded border border-borde px-3 py-2 text-center text-sm font-semibold no-underline"
  >
    Elegir talla y color
  </RouterLink>
  <div
    v-else
    class="flex flex-col gap-2"
  >
    <button
      ref="boton"
      type="button"
      data-agregar-rapido
      :aria-label="`Agregar al carrito: ${resumen.nombre}`"
      :aria-expanded="abierto"
      :aria-controls="abierto ? panelId : undefined"
      :aria-busy="cargando"
      class="bh-rapido inline-flex min-h-11 w-full items-center justify-center gap-2 rounded bg-primario px-3 py-2 text-sm font-semibold text-sobre-primario hover:bg-primario-hover"
      @click="pulsar"
    >
      <IconoMarca
        nombre="carrito"
        class="size-4"
      />
      <span>{{ cargando ? 'Un momento…' : 'Agregar al carrito' }}</span>
    </button>
    <!-- A `body`: dentro de la tarjeta, `fixed` queda atado a un ancestro con animación y cae al final de la página. -->
    <Teleport to="body">
      <div
        v-if="abierto && playera"
        class="bh-fondo"
        @click.self="cerrar"
        @keydown.esc="cerrar"
      >
        <div
          :id="panelId"
          ref="dialogo"
          role="dialog"
          aria-modal="true"
          aria-label="Elegir color y talla"
          tabindex="-1"
          class="bh-hoja text-sm"
        >
          <p class="font-titulo text-base font-semibold uppercase tracking-wider">
            {{ resumen.nombre }}
          </p>
          <SelectorVariante
            v-model:color="color"
            v-model:talla="talla"
            :playera="playera"
          />
          <p
            v-if="motivo"
            role="status"
            class="flex gap-2 text-error"
          >
            <span aria-hidden="true">⚠</span>{{ motivo }}
          </p>
          <div class="flex gap-2">
            <button
              type="button"
              data-confirmar-agregar
              :aria-busy="cargando"
              class="bh-rapido min-h-11 flex-1 rounded bg-primario px-3 py-2 font-semibold text-sobre-primario hover:bg-primario-hover"
              @click="confirmar"
            >
              Agregar
            </button>
            <button
              type="button"
              class="min-h-11 rounded border border-borde px-3 py-2"
              @click="cerrar"
            >
              Cancelar
            </button>
          </div>
        </div>
      </div>
    </Teleport>
    <p
      data-estado-carrito
      aria-live="polite"
      class="text-sm"
      :class="mensaje?.ok === false ? 'text-error' : 'text-exito'"
    >
      <template v-if="mensaje">
        <span aria-hidden="true">{{ mensaje.ok ? '✓ ' : '⚠ ' }}</span>{{ mensaje.texto }}
        <RouterLink
          v-if="!mensaje.ok"
          :to="fichaEnlace"
        >
          Elegir en la ficha
        </RouterLink>
      </template>
    </p>
  </div>
</template>
