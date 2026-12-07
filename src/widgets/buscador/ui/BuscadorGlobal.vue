<script setup lang="ts">
import { nextTick, ref, useTemplateRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { IconoMarca } from '@/compartido/ui'

const ruta = useRoute()
const enrutador = useRouter()
const valor = ref('')
/** Solo teléfono: el campo vive plegado tras la lupa. En escritorio siempre se ve (CSS). */
const abierto = ref(false)
const lupa = useTemplateRef('lupa')
const campo = useTemplateRef('campo')

/** Mismo parámetro que ya usa el catálogo: «texto». */
const textoDeRuta = () => (ruta.name === 'catalogo' && typeof ruta.query.texto === 'string' ? ruta.query.texto : '')
watch(() => [ruta.name, ruta.query.texto], () => (valor.value = textoDeRuta()), { immediate: true })

/** Recorta, une espacios y limita el largo; el texto solo viaja como parámetro de dirección. */
const limpiar = (t: string) => t.replace(/\s+/g, ' ').trim().slice(0, 100)

async function buscar() {
  const texto = limpiar(valor.value)
  const query = ruta.name === 'catalogo' ? { ...ruta.query } : {}
  delete query.pagina
  delete query.aviso
  if (texto) query.texto = texto
  else delete query.texto
  abierto.value = false
  await enrutador.push({ name: 'catalogo', query })
}
async function alternar() {
  abierto.value = !abierto.value
  if (abierto.value) {
    await nextTick()
    campo.value?.focus()
  }
}
function cerrarConEscape() {
  if (!abierto.value) return
  abierto.value = false
  lupa.value?.focus()
}
</script>

<template>
  <div class="bh-buscador">
    <button
      ref="lupa"
      type="button"
      class="bh-buscador__lupa"
      aria-label="Buscar"
      aria-controls="campo-busqueda"
      :aria-expanded="abierto"
      @click="alternar"
    >
      <IconoMarca :nombre="abierto ? 'cerrar' : 'buscar'" />
    </button>
    <form
      id="campo-busqueda"
      role="search"
      aria-label="Buscar en el catálogo"
      class="bh-buscador__campo"
      :data-abierto="abierto"
      novalidate
      @submit.prevent="buscar"
      @keydown.esc="cerrarConEscape"
    >
      <input
        ref="campo"
        v-model="valor"
        type="search"
        name="q"
        maxlength="100"
        autocomplete="off"
        enterkeyhint="search"
        placeholder="Buscar playeras"
        aria-label="Buscar playeras"
      >
      <button
        type="submit"
        aria-label="Buscar"
      >
        <IconoMarca nombre="buscar" />
      </button>
    </form>
  </div>
</template>
