<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { IconoMarca, LogoMarca } from '@/compartido/ui'
import { BotonCerrarSesion } from '@/funcionalidades/acceso'
import { useSesion } from '@/entidades/sesion'

const sesion = useSesion()
</script>

<template>
  <header class="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-x-2 border-b border-borde bg-fondo-profundo px-2 py-2 min-[360px]:px-3 min-[400px]:px-4 md:px-6">
    <RouterLink
      to="/"
      aria-label="BlackHellHeim, inicio"
      class="inline-flex min-h-11 items-center text-texto no-underline"
    >
      <LogoMarca class="h-4 w-auto min-[360px]:h-5 min-[400px]:h-7" />
    </RouterLink>
    <slot name="buscar" />
    <!-- Teléfono: barra inferior fija (pulgar). Escritorio: en línea dentro del encabezado. -->
    <nav
      aria-label="Principal"
      class="bh-barra"
    >
      <RouterLink
        to="/catalogo"
        class="bh-nav-item"
      >
        <IconoMarca nombre="catalogo" />
        <span class="bh-etiqueta">Catálogo</span>
      </RouterLink>
      <RouterLink
        v-if="sesion.activa"
        to="/pedidos"
        class="bh-nav-item"
      >
        <IconoMarca nombre="pedidos" />
        <span class="bh-etiqueta">Mis pedidos</span>
      </RouterLink>
      <RouterLink
        v-if="sesion.activa"
        to="/deseos"
        class="bh-nav-item"
      >
        <IconoMarca nombre="deseos" />
        <span class="bh-etiqueta">Lista de deseos</span>
      </RouterLink>
      <RouterLink
        v-if="sesion.activa && sesion.rol === 'Administrador'"
        to="/admin/creadoras"
        class="bh-nav-item"
      >
        <IconoMarca nombre="admin" />
        <span class="bh-etiqueta">Creadoras</span>
      </RouterLink>
      <RouterLink
        v-if="sesion.activa && sesion.rol === 'Administrador'"
        to="/admin/pedidos"
        class="bh-nav-item"
      >
        <IconoMarca nombre="admin" />
        <span class="bh-etiqueta">Administrar pedidos</span>
      </RouterLink>
      <RouterLink
        v-if="sesion.activa && sesion.rol === 'Administrador'"
        to="/admin/ventas"
        class="bh-nav-item"
      >
        <IconoMarca nombre="admin" />
        <span class="bh-etiqueta">Ventas</span>
      </RouterLink>
      <RouterLink
        v-if="sesion.activa && sesion.rol === 'Administrador'"
        to="/admin/resenas"
        class="bh-nav-item"
      >
        <IconoMarca nombre="admin" />
        <span class="bh-etiqueta">Reseñas</span>
      </RouterLink>
      <slot />
    </nav>
    <p
      v-if="sesion.activa"
      class="flex items-center whitespace-nowrap text-sm sm:gap-2"
    >
      <span class="hidden max-w-48 truncate text-texto-secundario lg:inline">{{ sesion.usuario?.correo }} · {{ sesion.rol }}</span>
      <RouterLink
        to="/cuenta"
        class="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 no-underline"
      >
        <IconoMarca
          nombre="cuenta"
          class="size-5"
        /><span class="sr-only sm:not-sr-only">Mi cuenta</span>
      </RouterLink>
      <BotonCerrarSesion class="min-h-11 whitespace-nowrap rounded border border-borde px-1.5 py-1 text-[11px] text-texto min-[360px]:px-2 min-[360px]:text-xs hover:border-texto-secundario" />
    </p>
    <RouterLink
      v-else
      to="/acceso"
      class="inline-flex min-h-11 items-center gap-1.5 no-underline"
    >
      <IconoMarca
        nombre="entrar"
        class="size-5"
      />Iniciar sesión
    </RouterLink>
  </header>
</template>
