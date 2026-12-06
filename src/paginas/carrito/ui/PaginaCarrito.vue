<script setup lang="ts">
import { onMounted, ref, useTemplateRef } from 'vue'
import { RouterLink } from 'vue-router'
import { MAX_CANTIDAD, useCarrito, type Linea, type ResultadoCarrito } from '@/entidades/carrito'
import { formatearPrecio } from '@/entidades/producto'
import { useFilas } from '../modelo/useFilas'

const carrito = useCarrito()
const { filas, nombrar } = useFilas(carrito)
const titulo = useTemplateRef('titulo')
const cargando = ref(true)
const anuncio = ref('')
const fallo = ref('')
onMounted(async () => {
  await carrito.cargar()
  cargando.value = false
})

async function hacer(operacion: Promise<ResultadoCarrito>, hecho: string) {
  anuncio.value = fallo.value = ''
  const r = await operacion
  if (r.ok) anuncio.value = hecho
  else fallo.value = r.mensaje
  return r.ok
}
async function cambiar(linea: Linea, etiqueta: string, evento: Event) {
  const control = evento.target as HTMLSelectElement
  const cantidad = Number(control.value)
  if (!(await hacer(carrito.cambiarCantidad(linea, cantidad), `Cantidad actualizada a ${cantidad}: ${etiqueta}.`)))
    control.value = String(linea.cantidad)
}
/** Si sale bien, el botón desaparece: el foco va al título. Si falla, se queda en el botón. */
async function reintentar(operacion: Promise<ResultadoCarrito>, hecho: string, intento: string) {
  anuncio.value = fallo.value = ''
  const r = await operacion
  if (r.ok) {
    anuncio.value = hecho
    titulo.value?.focus()
  } else fallo.value = `Volvimos a intentar ${intento} y volvió a fallar. ${r.mensaje}`
}
/** El botón pulsado desaparece: el foco vuelve al título. */
async function quitando(operacion: Promise<ResultadoCarrito>, hecho: string) {
  if (await hacer(operacion, hecho)) titulo.value?.focus()
}
const boton = 'min-h-11 rounded border border-borde px-4 py-2 text-texto hover:border-texto-secundario'
</script>

<template>
  <main class="mx-auto max-w-3xl px-4 py-8 text-texto sm:px-6">
    <h1
      ref="titulo"
      tabindex="-1"
      class="mb-4 text-3xl"
    >
      Carrito
    </h1>
    <p
      role="status"
      class="min-h-6 text-sm text-texto-secundario"
    >
      {{ cargando ? 'Cargando carrito…' : anuncio }}
    </p>
    <p
      v-if="fallo"
      data-fallo
      role="alert"
      class="mb-4 rounded border border-error p-3"
    >
      <span aria-hidden="true">⚠ </span>{{ fallo }}
    </p>

    <div
      v-if="carrito.error"
      role="alert"
      class="mb-4 rounded border border-error p-3"
    >
      <p><span aria-hidden="true">⚠ </span>{{ carrito.error }}</p>
      <button
        type="button"
        data-reintentar
        :class="boton"
        @click="reintentar(carrito.cargar(), 'Se cargó tu carrito.', 'cargar el carrito')"
      >
        Reintentar
      </button>
    </div>

    <p
      v-if="carrito.modo === 'local' && !carrito.persistente"
      class="mb-4 rounded border border-borde p-3"
    >
      Este navegador no permite guardar datos: el carrito no se conservará al cerrar la página.
    </p>

    <section
      v-if="carrito.pendientes.length"
      data-pendientes
      aria-labelledby="titulo-pendientes"
      class="mb-6 rounded border border-error p-3"
    >
      <h2 id="titulo-pendientes">
        Pendientes de unir a tu cuenta
      </h2>
      <p role="alert">
        {{ carrito.avisoFusion || 'El carrito de este navegador se conserva aquí hasta unirlo a tu cuenta.' }}
      </p>
      <ul>
        <li
          v-for="l in carrito.pendientes"
          :key="`${l.disenoSlug}/${l.varianteId}`"
          class="flex flex-wrap items-center justify-between gap-2 py-1"
        >
          <span>{{ nombrar(l) }} × {{ l.cantidad }}</span>
          <button
            type="button"
            :class="boton"
            :aria-label="`Quitar de pendientes: ${nombrar(l)}`"
            @click="quitando(carrito.quitarPendiente(l), `Quitaste ${nombrar(l)} de los pendientes.`)"
          >
            Quitar
          </button>
        </li>
      </ul>
      <button
        type="button"
        data-reintentar-fusion
        :class="boton"
        @click="reintentar(carrito.fusionar(), 'Se unió tu carrito a tu cuenta.', 'unir tu carrito')"
      >
        Reintentar
      </button>
    </section>

    <section
      v-if="carrito.omitidas.length"
      data-omitidas
      role="alert"
      class="mb-6 rounded border border-borde p-3"
    >
      <h2>No se agregaron a tu cuenta</h2>
      <ul>
        <li
          v-for="o in carrito.omitidas"
          :key="`${o.disenoSlug}/${o.varianteId}`"
        >
          {{ nombrar(o) }}: {{ o.motivo }}
        </li>
      </ul>
    </section>

    <template v-if="!cargando">
      <ul
        v-if="filas.length"
        class="flex flex-col gap-3"
      >
        <li
          v-for="(f, i) in filas"
          :key="f.id"
          data-linea
          class="flex flex-wrap items-center justify-between gap-3 rounded border border-borde bg-tarjeta p-4"
        >
          <div>
            <RouterLink
              :to="`/catalogo/${f.linea.disenoSlug}`"
              class="inline-flex min-h-11 items-center"
            >
              {{ f.nombre }}
            </RouterLink>
            <p>{{ f.variante }}</p>
            <p class="text-sm text-texto-secundario">
              {{ f.precio }}
            </p>
            <p
              v-if="f.aviso"
              class="text-sm"
            >
              <span
                aria-hidden="true"
                class="text-error"
              >⚠ </span>{{ f.aviso }}
            </p>
          </div>
          <div class="flex items-center gap-3">
            <label
              :for="`cantidad-${i}`"
              class="sr-only"
            >Cantidad de {{ f.etiqueta }}</label>
            <select
              :id="`cantidad-${i}`"
              :value="String(f.linea.cantidad)"
              class="min-h-11 rounded border border-borde bg-fondo px-3 text-texto"
              @change="cambiar(f.linea, f.etiqueta, $event)"
            >
              <option
                v-for="n in MAX_CANTIDAD"
                :key="n"
                :value="String(n)"
              >
                {{ n }}
              </option>
            </select>
            <button
              type="button"
              :class="boton"
              :aria-label="`Quitar ${f.etiqueta}`"
              @click="quitando(carrito.quitar(f.linea), `Quitaste ${f.etiqueta}.`)"
            >
              Quitar
            </button>
          </div>
        </li>
      </ul>
      <p v-else-if="!carrito.error">
        Tu carrito está vacío. <RouterLink to="/catalogo">
          Ver el catálogo
        </RouterLink>
      </p>

      <template v-if="filas.length">
        <p
          v-if="carrito.servidor"
          data-total
          class="mt-4 text-xl"
        >
          Total (sin envío): {{ formatearPrecio(carrito.servidor.totalMxn) }}
        </p>
        <p
          v-else
          class="mt-4"
        >
          El total se confirma al iniciar sesión.
          <RouterLink :to="{ path: '/acceso', query: { destino: '/carrito' } }">
            Iniciar sesión
          </RouterLink>
        </p>
        <div class="mt-4 flex flex-wrap items-center gap-3">
          <RouterLink
            to="/checkout"
            data-finalizar
            class="inline-flex min-h-11 items-center rounded bg-primario px-4 py-2 font-semibold text-sobre-primario hover:bg-primario-hover"
          >
            Finalizar compra
          </RouterLink>
          <button
            type="button"
            data-vaciar
            :class="boton"
            @click="quitando(carrito.vaciar(), 'Vaciaste el carrito.')"
          >
            Vaciar carrito
          </button>
        </div>
      </template>
    </template>
  </main>
</template>
