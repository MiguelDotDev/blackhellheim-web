<script setup lang="ts">
/** Iconos de trazo propios (24×24, currentColor). Decorativos: el texto de al lado da el nombre accesible. */
export type NombreIcono = 'inicio' | 'catalogo' | 'pedidos' | 'deseos' | 'avisos' | 'carrito' | 'cuenta' | 'admin' | 'entrar' | 'rombo' | 'buscar' | 'filtros' | 'cerrar'
defineProps<{ nombre: NombreIcono }>()
const trazos: Record<NombreIcono, string> = {
  inicio: 'M3 11 12 3l9 8M5 9.5V21h5v-6h4v6h5V9.5',
  catalogo: 'M8 3 3 6l2 4 3-1v12h8V9l3 1 2-4-5-3c-.5 1.8-2 3-4 3S8.5 4.8 8 3Z',
  pedidos: 'M3 7.5 12 3l9 4.5v9L12 21l-9-4.5v-9ZM3 7.5l9 4.5 9-4.5M12 12v9',
  deseos: 'M12 21C5 15.5 3 12 3 8.8A4.8 4.8 0 0 1 12 6.5a4.8 4.8 0 0 1 9 2.3C21 12 19 15.5 12 21Z',
  avisos: 'M6 17V11a6 6 0 1 1 12 0v6l2 2H4l2-2ZM10 21a2 2 0 0 0 4 0',
  carrito: 'M5 8h14l1 13H4L5 8ZM9 8V6a3 3 0 0 1 6 0v2',
  cuenta: 'M12 12a4.2 4.2 0 1 0 0-8.4 4.2 4.2 0 0 0 0 8.4ZM4 21c.6-4.2 3.6-6.5 8-6.5s7.4 2.3 8 6.5',
  admin: 'M12 3 4 6v6c0 4.5 3.2 7.8 8 9 4.8-1.2 8-4.5 8-9V6l-8-3ZM12 8v5M9.5 10.5h5',
  entrar: 'M14 4h5v16h-5M10 16l4-4-4-4M14 12H4',
  rombo: 'M12 2 20 12 12 22 4 12Z',
  buscar: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20 20l-4-4',
  filtros: 'M4 6h16M7 12h10M10 18h4',
  cerrar: 'M6 6l12 12M18 6 6 18',
}
</script>

<template>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.6"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path :d="trazos[nombre]" />
  </svg>
</template>
