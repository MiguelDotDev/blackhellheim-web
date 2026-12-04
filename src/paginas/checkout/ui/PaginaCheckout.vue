<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useCarrito } from '@/entidades/carrito'
import { CampoCodigo } from '@/funcionalidades/codigo-creadora'
import { OpcionesEnvio } from '@/funcionalidades/cotizar-envio'
import { FormularioDomicilio } from '@/funcionalidades/direccion-envio'
import { BotonPagar } from '@/funcionalidades/pagar'
import { solicitar, useCheckout } from '../modelo/useCheckout'
import ResumenPedido from './ResumenPedido.vue'

const carrito = useCarrito()
const checkout = useCheckout()
const enrutador = useRouter()
const cargando = ref(true)
const falloCarrito = ref('')
/** Si el API ya vació el carrito, valen las líneas del último intento. */
const lineas = computed(() => (carrito.servidor?.lineas.length ? carrito.servidor.lineas : (checkout.respaldo ?? [])))
const sinExistencia = computed(() => lineas.value.some((l) => !l.disponible))
const titulo = useTemplateRef('titulo')
const cabecera = useTemplateRef('cabecera')

async function cargar() {
  cargando.value = true
  falloCarrito.value = ''
  const r = await carrito.cargar()
  cargando.value = false
  if (!r.ok) falloCarrito.value = r.mensaje
  else if (!lineas.value.length && !carrito.pendientes.length) await enrutador.replace({ name: 'catalogo', query: { aviso: 'carrito-vacio' } })
}
onMounted(() => {
  // Al llegar (p. ej. con «Comprar ahora») el foco no queda en `body` y la página se anuncia.
  cabecera.value?.focus()
  void cargar()
})

watch(() => checkout.paso, async () => {
  await nextTick()
  titulo.value?.focus()
})

const solicitadas = computed(() => solicitar(lineas.value))
const cotizable = computed(() => !cargando.value && !falloCarrito.value && !carrito.pendientes.length && !sinExistencia.value && checkout.paso === 'envio')
// Cotiza al entrar al paso de envío y cada vez que cambia el carrito (FR-004).
watch(() => (cotizable.value && lineas.value.length ? JSON.stringify(solicitadas.value) : ''), (firma) => {
  if (firma) void checkout.cotizar(solicitadas.value)
})
const anuncio = computed(() => {
  if (cargando.value) return 'Cargando carrito…'
  if (checkout.paso === 'resumen') return 'Pedido creado.'
  if (checkout.paso !== 'envio') return ''
  if (checkout.creando) return 'Creando tu pedido…'
  if (checkout.cotizando) return 'Cargando tarifas de envío…'
  const n = checkout.metodos?.length
  return n ? `${n} ${n === 1 ? 'opción' : 'opciones'} de envío.` : ''
})
const titulos = { domicilio: 'Domicilio de envío', envio: 'Envío', resumen: 'Resumen del pedido' }

const opciones = useTemplateRef('opciones')
const errorMetodo = ref('')
watch(() => checkout.metodoId, () => (errorMetodo.value = ''))
const campoCodigo = useTemplateRef('campoCodigo')
watch(() => checkout.errorCodigo, async (e) => {
  if (!e) return
  await nextTick()
  campoCodigo.value?.enfocar()
})
function pedir() {
  if (checkout.metodos?.some((m) => m.id === checkout.metodoId)) {
    // Un código escrito pero no aplicado no se descarta en silencio.
    if (!checkout.codigoTexto.trim() || checkout.codigo) return void checkout.crear(lineas.value)
    checkout.errorCodigo ||= 'Aplica el código o quítalo antes de continuar.'
    return campoCodigo.value?.enfocar()
  }
  errorMetodo.value = 'Elige un método de envío.'
  opciones.value?.enfocar()
}
const aviso = useTemplateRef('aviso')
watch(() => checkout.fallo, async (f) => {
  if (!f || checkout.paso !== 'envio') return
  await nextTick()
  aviso.value?.focus()
})
const boton = 'min-h-11 rounded border border-borde px-4 py-2 text-texto hover:border-texto-secundario'
</script>

<template>
  <main class="mx-auto max-w-3xl px-4 py-8 text-texto sm:px-6">
    <h1
      ref="cabecera"
      tabindex="-1"
      class="mb-4 text-3xl"
    >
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
          v-if="checkout.paso !== 'resumen'"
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
          {{ titulos[checkout.paso] }}
        </h2>
        <div
          v-if="checkout.fallo"
          ref="aviso"
          data-fallo-envio
          role="alert"
          tabindex="-1"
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
            v-if="checkout.paso === 'envio' && !checkout.metodos"
            type="button"
            data-recotizar
            :class="boton"
            @click="checkout.cotizar(solicitadas)"
          >
            Reintentar
          </button>
        </div>
        <div
          role="status"
          data-revisar-pedidos
        >
          <p
            v-if="checkout.revisarPedidos"
            class="mb-4 rounded border border-aviso p-3"
          >
            Tu pedido podría haberse creado ya. Antes de reintentar, revisa <RouterLink :to="{ name: 'pedidos' }">
              Mis pedidos
            </RouterLink>
          </p>
        </div>
        <FormularioDomicilio
          v-if="checkout.paso === 'domicilio'"
          v-model="checkout.borrador"
          :errores-servidor="checkout.erroresDomicilio"
          @enviar="checkout.conDomicilio"
        />
        <template v-else-if="checkout.paso === 'resumen' && checkout.pedido">
          <ResumenPedido
            :pedido="checkout.pedido"
            :vistas="checkout.intento?.lineas ?? []"
          />
          <div class="flex flex-wrap gap-2">
            <button
              type="button"
              data-cambiar-domicilio
              :class="boton"
              @click="checkout.cambiarDomicilio()"
            >
              Cambiar domicilio
            </button>
            <button
              type="button"
              data-cambiar-envio
              :class="boton"
              @click="checkout.cambiarEnvio()"
            >
              Cambiar envío
            </button>
          </div>
          <BotonPagar
            :pedido="checkout.pedido"
            class="mt-4"
            @actualizado="checkout.pedido = $event"
          />
        </template>
        <template v-else>
          <p>{{ checkout.borrador.destinatario }}: {{ checkout.borrador.calle }}, {{ checkout.borrador.ciudad }}, {{ checkout.borrador.estado }}, C.P. {{ checkout.borrador.codigoPostal }}</p>
          <button
            type="button"
            data-cambiar-domicilio
            :disabled="checkout.creando"
            :class="[boton, 'mt-2']"
            @click="checkout.cambiarDomicilio()"
          >
            Cambiar domicilio
          </button>
          <template v-if="checkout.metodos">
            <OpcionesEnvio
              ref="opciones"
              v-model="checkout.metodoId"
              :metodos="checkout.metodos"
              :error="errorMetodo"
              :disabled="checkout.creando"
              class="mt-4"
            />
            <CampoCodigo
              v-if="checkout.metodos.length"
              ref="campoCodigo"
              v-model:texto="checkout.codigoTexto"
              v-model:aplicado="checkout.codigo"
              v-model:error="checkout.errorCodigo"
              :disabled="checkout.creando"
              class="mt-4"
            />
            <button
              v-if="checkout.metodos.length"
              type="button"
              data-crear-pedido
              :aria-disabled="checkout.creando"
              class="mt-4 min-h-11 rounded bg-primario px-4 py-2 font-semibold text-sobre-primario hover:bg-primario-hover"
              @click="pedir"
            >
              Ver resumen del pedido
            </button>
          </template>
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
