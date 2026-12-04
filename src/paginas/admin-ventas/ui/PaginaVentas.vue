<script setup lang="ts">
import { computed, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { crearClienteApi, type components, type Resultado } from '@/compartido/api'
import { describirFalloAdmin, obtenerVentas } from '@/entidades/pedido'
import { formatearPrecio } from '@/entidades/producto'
import { useSesion } from '@/entidades/sesion'

const ruta = useRoute()
const sesion = useSesion()
const ventas = shallowRef<components['schemas']['VentasDto']>()
const fallo = shallowRef<Extract<Resultado<unknown>, { ok: false }>>()
const cargando = ref(false)
const titulo = useTemplateRef('titulo')
/** Las respuestas de consultas anteriores se ignoran. */
let version = 0

async function consultar() {
  const mia = ++version
  ventas.value = undefined
  fallo.value = undefined
  cargando.value = false
  if (!sesion.activa) return void (fallo.value = { ok: false, estado: 401 })
  cargando.value = true
  const r = await obtenerVentas(crearClienteApi(undefined, { obtenerToken: () => sesion.token, renovar: sesion.renovar }))
  if (mia !== version) return
  cargando.value = false
  if (r.ok) ventas.value = r.data
  else fallo.value = r
}
function reintentar() {
  titulo.value?.focus()
  void consultar()
}
watch(() => sesion.activa, () => void consultar(), { immediate: true })
onMounted(() => titulo.value?.focus())
const anuncio = computed(() => (cargando.value ? 'Consultando las ventas…' : ventas.value ? `Pedidos entregados: ${ventas.value.pedidosEntregados}.` : ''))
</script>

<template>
  <main class="mx-auto max-w-5xl px-4 py-8 text-texto sm:px-6">
    <h1
      ref="titulo"
      tabindex="-1"
      class="mb-4 text-3xl"
    >
      Ventas
    </h1>
    <p
      role="status"
      class="mb-4 min-h-6 text-sm text-texto-secundario"
    >
      {{ anuncio }}
    </p>
    <div
      v-if="fallo"
      role="alert"
      class="mb-4 rounded border border-error p-3"
    >
      <p><span aria-hidden="true">⚠ </span>No pudimos cargar las ventas. {{ fallo.estado === 404 ? 'El servidor no encontró la consulta.' : describirFalloAdmin(fallo) }}</p>
      <RouterLink
        v-if="fallo.estado === 401"
        :to="{ name: 'acceso', query: { destino: ruta.fullPath } }"
      >
        Iniciar sesión
      </RouterLink>
      <button
        v-else-if="fallo.estado !== 403"
        type="button"
        data-reintentar
        class="mt-2 min-h-11 rounded border border-borde px-3 py-1"
        @click="reintentar"
      >
        Reintentar
      </button>
    </div>
    <template v-if="ventas">
      <dl class="mb-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt class="text-texto-secundario">
          Pedidos entregados (con y sin código)
        </dt>
        <dd data-entregados>
          {{ ventas.pedidosEntregados }}
        </dd>
        <dt class="text-texto-secundario">
          Total entregado
        </dt>
        <dd data-total-entregado>
          {{ formatearPrecio(ventas.totalEntregadoMxn) }}
        </dd>
      </dl>
      <p class="mb-2">
        Una venta es un pedido en estado Entregado. Una compra es un pedido pagado, en producción, enviado o entregado. Los importes incluyen el envío.
      </p>
      <p
        v-if="!ventas.pedidosEntregados"
        data-sin-ventas
        class="mb-4"
      >
        No hay ventas porque ningún pedido está en estado Entregado. Un pedido solo se puede marcar como entregado cuando está Enviado.
      </p>
      <h2 class="mb-2 mt-6 text-xl">
        Por código de creadora
      </h2>
      <p v-if="!ventas.porCodigo.length">
        No hay códigos de creadora.
      </p>
      <div
        v-else
        role="region"
        aria-label="Tabla de ventas por código"
        tabindex="0"
        class="relative overflow-x-auto"
      >
        <table class="w-full text-left">
          <caption class="sr-only">
            Ventas y compras por código de creadora
          </caption>
          <thead>
            <tr class="border-b border-borde">
              <th
                v-for="c in ['Código', 'Creadora', 'Situación', 'Ventas', 'Total vendido', 'Compras', 'Total en compras', 'Detalle']"
                :key="c"
                scope="col"
                class="p-2"
              >
                {{ c }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="v in ventas.porCodigo"
              :key="v.codigo"
              class="border-b border-borde"
            >
              <th
                scope="row"
                class="p-2"
              >
                {{ v.codigo }}
              </th>
              <td class="p-2">
                {{ v.nombreCreadora }}
              </td>
              <td class="p-2">
                {{ v.activo ? 'Activo' : 'Inactivo' }}
              </td>
              <td class="p-2">
                {{ v.pedidosEntregados }}
              </td>
              <td class="p-2">
                {{ formatearPrecio(v.totalEntregadoMxn) }}
              </td>
              <td class="p-2">
                {{ v.compras }}
              </td>
              <td class="p-2">
                {{ formatearPrecio(v.totalComprasMxn) }}
              </td>
              <td class="p-2">
                <RouterLink
                  :to="{ name: 'admin-pedidos', query: { codigo: v.codigo, soloCompras: 'true' } }"
                  class="inline-flex min-h-11 items-center"
                >
                  Ver compras<span class="sr-only"> de {{ v.codigo }}</span>
                </RouterLink>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </main>
</template>
