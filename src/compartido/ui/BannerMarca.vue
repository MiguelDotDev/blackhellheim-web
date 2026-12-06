<script setup lang="ts">
import { computed, useId } from 'vue'

/**
 * Banner original en SVG/CSS: ventanas ojivales, rosetón y resplandor. Sin imágenes externas.
 * variante: hero (portada), promo, categoria, cabecera (encabezado de sección, bajo).
 */
const props = withDefaults(defineProps<{ variante?: 'hero' | 'promo' | 'categoria' | 'cabecera'; tono?: 'sangre' | 'violeta' | 'plata' }>(), { variante: 'cabecera', tono: 'sangre' })
const id = useId()
const radios = Array.from({ length: 12 }, (_, i) => {
  const a = (i * Math.PI) / 6
  return { x: Math.round(Math.cos(a) * 90 * 10) / 10, y: Math.round(Math.sin(a) * 90 * 10) / 10 }
})
const alturas = { hero: 'min-h-[22rem] sm:min-h-[26rem]', promo: 'min-h-40', categoria: 'min-h-32', cabecera: 'min-h-24' }
const clase = computed(() => alturas[props.variante])
const color = computed(() => ({ sangre: 'var(--color-sangre)', violeta: 'var(--color-turquesa)', plata: 'var(--color-acento)' })[props.tono])
const posRoseton = computed(() => (props.variante === 'hero' ? 'translate(640 150) scale(1.7)' : 'translate(690 90) scale(0.95)'))
</script>

<template>
  <div
    class="bh-banner"
    :class="clase"
  >
    <svg
      class="bh-banner__arte"
      viewBox="0 0 800 300"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient
          :id="`${id}-g`"
          cx="78%"
          cy="30%"
          r="70%"
        >
          <stop
            offset="0"
            :stop-color="color"
            stop-opacity=".55"
          />
          <stop
            offset="1"
            :stop-color="color"
            stop-opacity="0"
          />
        </radialGradient>
        <linearGradient :id="`${id}-v`">
          <stop
            offset="0"
            stop-color="var(--color-fondo-profundo)"
            stop-opacity=".95"
          />
          <stop
            offset=".7"
            stop-color="var(--color-fondo-profundo)"
            stop-opacity=".35"
          />
          <stop
            offset="1"
            stop-color="var(--color-fondo-profundo)"
            stop-opacity="0"
          />
        </linearGradient>
        <pattern
          :id="`${id}-p`"
          width="56"
          height="120"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M6 120V50C6 30 16 14 28 4c12 10 22 26 22 46v70M16 120V56c0-14 5-26 12-34 7 8 12 20 12 34v64"
            fill="none"
            stroke="var(--color-borde)"
            stroke-width="1.2"
          />
        </pattern>
      </defs>
      <rect
        width="800"
        height="300"
        :fill="`url(#${id}-p)`"
        opacity=".7"
      />
      <rect
        class="bh-brasa"
        width="800"
        height="300"
        :fill="`url(#${id}-g)`"
      />
      <g
        :transform="posRoseton"
        fill="none"
        :stroke="color"
        stroke-width="1.2"
        opacity=".55"
      >
        <circle r="90" />
        <circle r="74" />
        <circle r="30" />
        <circle r="12" />
        <line
          v-for="(r, i) in radios"
          :key="i"
          x1="0"
          y1="0"
          :x2="r.x"
          :y2="r.y"
        />
        <circle
          v-for="(r, i) in radios"
          :key="`c${i}`"
          :cx="r.x * 0.62"
          :cy="r.y * 0.62"
          r="6"
        />
      </g>
      <rect
        width="800"
        height="300"
        :fill="`url(#${id}-v)`"
      />
    </svg>
    <div class="bh-banner__contenido bh-entra">
      <slot />
    </div>
  </div>
</template>
