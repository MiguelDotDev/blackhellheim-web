<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useCarrito } from '@/entidades/carrito'
import { OpcionesEnvio } from '@/funcionalidades/cotizar-envio'
import { FormularioDomicilio } from '@/funcionalidades/direccion-envio'
import { useCheckout } from '../modelo/useCheckout'

const carrito = useCarrito()
const checkout = useCheckout()
const enrutador = useRouter()
const cargando = ref(true)
const falloCarrito = ref('')
const lineas = computed(() => carrito.servidor?.lineas ?? [])
const sinExistencia = computed(() => lineas.value.some((l) => !l.disponible))
const titulo = useTemplateRef('titulo')

async function cargar() {
  cargando.value = true
  falloCarrito.value = ''
  const r = await carrito.cargar()
  cargando.value = false
  if (!r.ok) falloCarrito.value = r.mensaje
  else if (!lineas.value.length && !carrito.pendientes.length) await enrutador.replace({ name: 'catalogo', query: { aviso: 'carrito-vacio' } })
}
onMounted(cargar)

watch(() => checkout.paso, async () => {
  await nextTick()
  titulo.value?.focus()
})

/** Solo identificadores y cantidades: nunca precios (FR-005). */
const solicitadas = computed(() => lineas.value.map(({ disenoSlug, varianteId, cantidad }) => ({ disenoSlug, varianteId, cantidad })))
const cotizable = computed(() => !cargando.value && !falloCarrito.value && !carrito.pendientes.length && !sinExistencia.value && checkout.paso === 'envio')
// Cotiza al entrar al paso de envío y cada vez que cambia el carrito (FR-004).
watch(() => (cotizable.value && lineas.value.length ? JSON.stringify(solicitadas.value) : ''), (firma) => {
  if (firma) void checkout.cotizar(solicitadas.value)
})
const anuncio = computed(() => {
  if (cargando.value) return 'Cargando carrito…'
  if (checkout.paso !== 'envio') return ''
  if (checkout.cotizando) return 'Cargando tarifas de envío…'
  const n = checkout.metodos?.length
  return n ? `${n} ${n === 1 ? 'opción' : 'opciones'} de envío.` : ''
})
const boton = 'min-h-11 rounded border border-borde px-4 py-2 text-texto hover:border-texto-secundario'
</script>

<template>
  <main class="mx-auto max-w-3xl px-4 py-8 text-texto sm:px-6">
    <h1 class="mb-4 text-3xl">
      Checkout
    </h1>
    <p
      role="status"
      class="min-h-6 text-sm text-texto-secundario"
    >
      {{ anuncio }}
    </p>
    <template v-if="!cargando">
      <div
        v-if="falloCarrito"
        role="alert"
        class="rounded border border-error p-3"
      >
        <p><span aria-hidden="true">⚠ </span>{{ falloCarrito }}</p>
        <button
          type="button"
          data-reintentar
          :class="boton"
          @click="cargar"
        >
          Reintentar
        </button>
      </div>
      <div
        v-else-if="carrito.pendientes.length || sinExistencia"
        role="alert"
        class="rounded border border-error p-3"
      >
        <p>
          <span aria-hidden="true">⚠ </span>{{ sinExistencia ? 'Hay playeras sin existencia en tu carrito.' : 'Parte de tu carrito aún no se une a tu cuenta.' }}
        </p>
        <RouterLink :to="{ name: 'carrito' }">
          Volver al carrito
        </RouterLink>
      </div>
      <template v-else-if="lineas.length">
        <p
          v-if="carrito.omitidas.length"
          role="alert"
          class="mb-4 rounded border border-borde p-3"
        >
          Algunas playeras no se agregaron a tu cuenta. <RouterLink :to="{ name: 'carrito' }">
            Revisa tu carrito
          </RouterLink>
        </p>
        <ul
          aria-label="Playeras del pedido"
          class="mb-6"
        >
          <li
            v-for="l in lineas"
            :key="`${l.disenoSlug}/${l.varianteId}`"
          >
            {{ l.disenoNombre }}, {{ l.color }}, talla {{ l.talla }} × {{ l.cantidad }}
          </li>
        </ul>
        <h2
          ref="titulo"
          tabindex="-1"
          class="mb-4 text-2xl"
        >
          {{ checkout.paso === 'domicilio' ? 'Domicilio de envío' : 'Envío' }}
        </h2>
        <div
          v-if="checkout.fallo"
          data-fallo-envio
          role="alert"
          class="mb-4 rounded border border-error p-3"
        >
          <p><span aria-hidden="true">⚠ </span>{{ checkout.fallo.mensaje }}</p>
          <ul v-if="checkout.fallo.errores.length">
            <li
              v-for="e in checkout.fallo.errores"
              :key="e"
            >
              {{ e }}
            </li>
          </ul>
          <button
            v-if="checkout.paso === 'envio'"
            type="button"
            data-recotizar
            :class="boton"
            @click="checkout.cotizar(solicitadas)"
          >
            Reintentar
          </button>
        </div>
        <FormularioDomicilio
          v-if="checkout.paso === 'domicilio'"
          v-model="checkout.borrador"
          :errores-servidor="checkout.erroresDomicilio"
          @enviar="checkout.conDomicilio"
        />
        <template v-else>
          <p>{{ checkout.borrador.destinatario }}: {{ checkout.borrador.calle }}, {{ checkout.borrador.ciudad }}, {{ checkout.borrador.estado }}, C.P. {{ checkout.borrador.codigoPostal }}</p>
          <button
            type="button"
            data-cambiar-domicilio
            :class="[boton, 'mt-2']"
            @click="checkout.cambiarDomicilio()"
          >
            Cambiar domicilio
          </button>
          <OpcionesEnvio
            v-if="checkout.metodos"
            v-model="checkout.metodoId"
            :metodos="checkout.metodos"
            class="mt-4"
          />
        </template>
      </template>
      <p v-else>
        Tu carrito está vacío. <RouterLink :to="{ name: 'catalogo' }">
          Ver el catálogo
        </RouterLink>
      </p>
    </template>
  </main>
</template>
