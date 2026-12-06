import { createRouter, createWebHistory, type RouterHistory } from 'vue-router'
import { useSesion } from '@/entidades/sesion'
import { PaginaCreadoras } from '@/paginas/admin-creadoras'
import { PaginaAdminResenas } from '@/paginas/admin-resenas'
import { PaginaAdminPedido, PaginaAdminPedidos } from '@/paginas/admin-pedidos'
import { PaginaVentas } from '@/paginas/admin-ventas'
import { PaginaDisenos, PaginaEditarDiseno } from '@/paginas/admin-disenos'
import { PaginaAcceso } from '@/paginas/acceso'
import { PaginaCarrito } from '@/paginas/carrito'
import { PaginaCatalogo } from '@/paginas/catalogo'
import { PaginaCheckout } from '@/paginas/checkout'
import { PaginaCuenta } from '@/paginas/cuenta'
import { PaginaDetalleProducto } from '@/paginas/detalle-producto'
import { PaginaHistorialPedidos } from '@/paginas/historial-pedidos'
import { PaginaInicio } from '@/paginas/inicio'
import { PaginaDeseos } from '@/paginas/lista-deseos'
import { PaginaNoEncontrada } from '@/paginas/no-encontrada'
import { PaginaNotificaciones } from '@/paginas/notificaciones'
import { PaginaPedido } from '@/paginas/pedido'
import { PaginaPagoCancelado, PaginaResultadoPago } from '@/paginas/resultado-pago'
import { PaginaSinPermiso } from '@/paginas/sin-permiso'

declare module 'vue-router' {
  interface RouteMeta {
    requiereSesion?: boolean
    /** Rol exigido (implica sesión). El servidor sigue siendo la autoridad. */
    rol?: string
  }
}

export function crearEnrutador(historial: RouterHistory = createWebHistory()) {
  const enrutador = createRouter({
    history: historial,
    routes: [
      { path: '/', name: 'inicio', component: PaginaInicio },
      { path: '/catalogo', name: 'catalogo', component: PaginaCatalogo },
      { path: '/catalogo/:slug', name: 'detalle-producto', component: PaginaDetalleProducto },
      { path: '/carrito', name: 'carrito', component: PaginaCarrito },
      { path: '/checkout', name: 'checkout', component: PaginaCheckout, meta: { requiereSesion: true } },
      // Sin guardia: la página explica la falta de sesión y reintenta al volver la red.
      { path: '/pago/resultado', name: 'pago-resultado', component: PaginaResultadoPago },
      { path: '/pago/cancelado', name: 'pago-cancelado', component: PaginaPagoCancelado },
      { path: '/pedidos', name: 'pedidos', component: PaginaHistorialPedidos, meta: { requiereSesion: true } },
      { path: '/pedidos/:id', name: 'pedido', component: PaginaPedido, meta: { requiereSesion: true } },
      { path: '/deseos', name: 'deseos', component: PaginaDeseos, meta: { requiereSesion: true } },
      { path: '/notificaciones', name: 'notificaciones', component: PaginaNotificaciones, meta: { requiereSesion: true } },
      { path: '/acceso', name: 'acceso', component: PaginaAcceso },
      { path: '/cuenta', name: 'cuenta', component: PaginaCuenta, meta: { requiereSesion: true } }, // TEMPORAL: se sustituye en la HU-11/HU-18
      { path: '/admin/disenos', name: 'admin-disenos', component: PaginaDisenos, meta: { rol: 'Administrador' } },
      { path: '/admin/disenos/nuevo', name: 'admin-diseno-nuevo', component: PaginaEditarDiseno, meta: { rol: 'Administrador' } },
      { path: '/admin/disenos/:id', name: 'admin-diseno', component: PaginaEditarDiseno, meta: { rol: 'Administrador' } },
      { path: '/admin/creadoras', name: 'admin-creadoras', component: PaginaCreadoras, meta: { rol: 'Administrador' } },
      { path: '/admin/pedidos', name: 'admin-pedidos', component: PaginaAdminPedidos, meta: { rol: 'Administrador' } },
      { path: '/admin/pedidos/:id', name: 'admin-pedido', component: PaginaAdminPedido, meta: { rol: 'Administrador' } },
      { path: '/admin/resenas', name: 'admin-resenas', component: PaginaAdminResenas, meta: { rol: 'Administrador' } },
      { path: '/admin/ventas', name: 'admin-ventas', component: PaginaVentas, meta: { rol: 'Administrador' } },
      { path: '/sin-permiso', name: 'sin-permiso', component: PaginaSinPermiso },
      { path: '/:rutaNoEncontrada(.*)*', name: 'no-encontrada', component: PaginaNoEncontrada },
    ],
  })
  enrutador.beforeEach((a) => {
    if (!a.meta.requiereSesion && !a.meta.rol) return
    const sesion = useSesion()
    if (!sesion.activa) return { name: 'acceso', query: { destino: a.fullPath } }
    if (a.meta.rol && sesion.rol !== a.meta.rol) return { name: 'sin-permiso' }
  })
  return enrutador
}

export const enrutador = crearEnrutador()
