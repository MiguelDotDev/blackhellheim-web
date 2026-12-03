<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useCarrito } from '@/entidades/carrito'
import { FormularioDomicilio, type Domicilio } from '@/funcionalidades/direccion-envio'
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
function conDomicilio(d: Domicilio) {
  checkout.borrador = d
  checkout.paso = 'envio'
}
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
      {{ cargando ? 'Cargando carrito…' : '' }}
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
        <FormularioDomicilio
          v-if="checkout.paso === 'domicilio'"
          v-model="checkout.borrador"
          @enviar="conDomicilio"
        />
        <template v-else>
          <p>{{ checkout.borrador.destinatario }}: {{ checkout.borrador.calle }}, {{ checkout.borrador.ciudad }}, {{ checkout.borrador.estado }}, C.P. {{ checkout.borrador.codigoPostal }}</p>
          <button
            type="button"
            data-cambiar-domicilio
            :class="[boton, 'mt-2']"
            @click="checkout.paso = 'domicilio'"
          >
            Cambiar domicilio
          </button>
        </template>
      </template>
    </template>
  </main>
</template>
