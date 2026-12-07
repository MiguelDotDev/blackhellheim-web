<script setup lang="ts">
import { ref } from 'vue'
import { FormularioAcceso, FormularioRegistro } from '@/funcionalidades/acceso'
import { useSesion } from '@/entidades/sesion'
import { BannerMarca } from '@/compartido/ui'

const sesion = useSesion()
const modos = [
  { id: 'acceso', texto: 'Iniciar sesión' },
  { id: 'registro', texto: 'Crear cuenta' },
] as const
const modo = ref<(typeof modos)[number]['id']>('acceso')
/** Flechas izquierda/derecha cambian de pestaña (patrón WAI-ARIA de tabs). */
function teclado(e: KeyboardEvent) {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
  modo.value = modo.value === 'acceso' ? 'registro' : 'acceso'
  ;(document.getElementById(`pestana-${modo.value}`) as HTMLElement | null)?.focus()
}
</script>

<template>
  <main class="mx-auto max-w-3xl px-4 py-8 sm:px-6">
    <BannerMarca
      variante="cabecera"
      class="mb-6"
    >
      <h1 class="text-3xl text-texto">
        Acceso
      </h1>
    </BannerMarca>
    <p
      v-if="sesion.activa"
      role="status"
      class="mb-6 flex gap-2 rounded border border-exito bg-tarjeta p-3 text-texto"
    >
      <span
        aria-hidden="true"
        class="text-exito"
      >✓</span>Sesión iniciada como {{ sesion.usuario?.correo }}.
    </p>
    <div class="mx-auto max-w-md">
      <div
        role="tablist"
        aria-label="Acceso a tu cuenta"
        class="bh-pestanas mb-4"
        :data-modo="modo"
        @keydown="teclado"
      >
        <span
          aria-hidden="true"
          class="bh-pestanas__marca"
        />
        <button
          v-for="m in modos"
          :id="`pestana-${m.id}`"
          :key="m.id"
          type="button"
          role="tab"
          :aria-selected="modo === m.id"
          :aria-controls="`panel-${m.id}`"
          :tabindex="modo === m.id ? 0 : -1"
          class="bh-pestana"
          @click="modo = m.id"
        >
          {{ m.texto }}
        </button>
      </div>
      <div
        v-show="modo === 'acceso'"
        id="panel-acceso"
        role="tabpanel"
        aria-labelledby="pestana-acceso"
        class="bh-panel-entra"
      >
        <FormularioAcceso />
      </div>
      <div
        v-show="modo === 'registro'"
        id="panel-registro"
        role="tabpanel"
        aria-labelledby="pestana-registro"
        class="bh-panel-entra"
      >
        <FormularioRegistro />
      </div>
    </div>
  </main>
</template>
