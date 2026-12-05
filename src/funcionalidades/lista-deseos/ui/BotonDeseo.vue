<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useSesion } from '@/entidades/sesion'
import { useDeseos } from '../modelo/useDeseos'

/** `deshabilitado`: lo que se ve alrededor son datos guardados (sin servidor). */
const props = defineProps<{ slug: string; nombre: string; deshabilitado?: boolean }>()
const ruta = useRoute()
const enrutador = useRouter()
const sesion = useSesion()
const deseos = useDeseos()
const aviso = ref('')
const marcado = computed(() => deseos.marcados.has(props.slug))
const sinServidor = computed(() => props.deshabilitado || deseos.sinRed || deseos.estado === 'fallo')
/** Con sesión, sin la lista cargada no se sabe si ya está marcado. */
const apagado = computed(() => sinServidor.value || (sesion.activa && deseos.estado !== 'lista'))

onMounted(() => void deseos.cargar())
watch(() => props.slug, () => (aviso.value = ''))

async function pulsar() {
  aviso.value = ''
  if (!sesion.activa) return void enrutador.push({ name: 'acceso', query: { destino: ruta.fullPath } })
  aviso.value = (await deseos.cambiar(props.slug, !marcado.value)) ?? ''
}
</script>

<template>
  <div class="flex flex-col items-end gap-1">
    <button
      type="button"
      data-deseo
      :aria-pressed="marcado"
      :aria-label="`Guardar ${nombre} en tu lista de deseos${sinServidor ? ' (necesita conexión)' : ''}`"
      :title="sinServidor ? 'Necesita conexión' : undefined"
      :disabled="apagado"
      class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-borde bg-fondo text-2xl text-texto aria-pressed:text-acento disabled:cursor-not-allowed disabled:text-texto-secundario"
      @click="pulsar"
    >
      <span aria-hidden="true">{{ marcado ? '♥' : '♡' }}</span>
    </button>
    <p
      role="status"
      class="text-sm"
    >
      <span
        v-if="aviso"
        class="block rounded border border-error bg-tarjeta p-2 text-texto"
      >{{ aviso }}</span>
    </p>
  </div>
</template>
