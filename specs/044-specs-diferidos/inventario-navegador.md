# Inventario de lo que guarda el navegador (HU-44)

**Fecha**: 2026-12-05 · **Base**: `e76c03f`. Obtenido del código de `src/`, `vite.config.ts`, del build, de una ejecución local contra el mock (Firefox) y, para las imágenes, de una lectura en producción. Es una descripción técnica: **no acredita cumplimiento legal**, y la calificación de «dato personal» debe confirmarla asesoría.

## Persiste en el dispositivo

| Mecanismo | Nombre | Qué contiene | Cuánto dura | ¿Personal? | Origen |
|---|---|---|---|---|---|
| Cookie `HttpOnly`, `SameSite=Lax`, `Secure` fuera de desarrollo | `refresh` | Token de refresco (la pone el API; el JavaScript no la lee) | 7 días; el API la borra al cerrar sesión o si falla la renovación | **Sí**: identifica la sesión de una cuenta | API: `AuthEndpoints.cs`, `EmisorSesion.cs` (repo `blackhellheim-api`) |
| IndexedDB | `bhh-carrito` (almacén `carrito`, clave `lineas`) | Carrito sin sesión: playera, variante, cantidad, nombre, color y talla; sin precios ni identidad | Hasta quitarlo, o hasta fusionarlo al iniciar sesión (queda vacío) | No identifica por sí solo, pero revela intención de compra a quien use el dispositivo | `src/entidades/carrito/api/local.ts` |
| IndexedDB | `bhh-sin-conexion` (almacén `catalogo`; claves `resumenes-v1` y `fichas-v1`) | Datos públicos del catálogo visto (máx. 100 resúmenes y 30 fichas) con la hora en que se guardaron | Sin caducidad; **no se borra al cerrar sesión** | No identifica, pero deja rastro de qué se vio | `src/compartido/lib/almacen-local.ts`, `src/entidades/producto/api/local.ts` |
| Caché del service worker | `workbox-precache-v2-<origen>` | La aplicación: HTML, JS, CSS, fuentes, iconos y manifiesto | Se sustituye con cada versión | No | `vite.config.ts` |
| Caché del service worker | `imagenes-catalogo` | Imágenes del catálogo traídas de Azure Blob (`/arte/`) | Máx. 30 entradas, 30 días; no se borra al cerrar sesión | No identifica, pero deja rastro de qué se vio | `vite.config.ts` |
| IndexedDB (la crea Workbox) | `workbox-expiration` (almacén `cache-entries`) | URL y hora de cada imagen de `imagenes-catalogo` | Igual que esa caché | Igual que esa caché | Plugin de caducidad en `sw.js` |
| `sessionStorage` (lo escribe `vue-router`) | `vue-router:scroll` | Posiciones de desplazamiento; en la ejecución observada, `{}` | Hasta cerrar la pestaña | No | Librería `vue-router` |
| Caché HTTP del navegador | respuestas de `/api/catalogo/playeras` | El API responde `public, max-age=60` (visto en producción) | 60 segundos de vigencia | No: catálogo público | API |
| Historial del navegador | `history.state` y la dirección | Rutas visitadas (incluye `?destino=` y, en rutas de pedido, su identificador) | Lo gestiona el navegador | El identificador de un pedido es un dato ligado a la cuenta | `vue-router` |

`localStorage`: el código de la aplicación no lo usa; en la ejecución observada estaba vacío. `document.cookie`: la aplicación no crea cookies desde JavaScript.

## Solo en memoria (se pierde al recargar o cerrar)

Token de acceso, rol y perfil (correo); domicilio y datos del checkout; pedidos; lista de deseos; reseñas; datos de administración. Las rutas `/api` no pasan por el service worker.

`BroadcastChannel` `bhh-carrito` solo avisa «cambio» entre pestañas y el bloqueo `bhh-carrito-fusion` no guarda datos.

## Peticiones a terceros

- Imágenes del catálogo: `*.blob.core.windows.net` (el servidor recibe la IP y las cabeceras habituales).
- Pago: la persona sale a `checkout.stripe.com`; lo que Stripe guarde en su dominio no está inventariado aquí.

## No existe hoy

Aviso de privacidad publicado, casilla de aceptación, banner o preferencias de cookies, botón para borrar los datos locales, analítica propia, avisos push. Los pedidos **no** se guardan para verlos sin conexión.

## No verificado

- Caché HTTP del navegador para el resto de respuestas de `/api`, en especial las privadas (algunas consultas usan `no-store`; no se auditaron las cabeceras de todas).
- Cookies o registros que añada la plataforma de Azure con sesión; autocompletado y gestor de contraseñas del navegador.
- Otros navegadores (Chrome, Safari) y la app instalada en Android.
