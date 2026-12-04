# Especificación de la funcionalidad: PWA instalable y consulta sin conexión (HU-39)

**Rama de trabajo**: `sprint/11` · **Creada**: 2026-11-11 · **Reescrita**: 2026-12-04 · **Estado**: Aprobada (2026-12-04); implementadas las etapas 1 y 2 (2b sin publicar)
**Historia**: HU-39 · **Sprint**: 11 · **Repos**: web · **Componente**: FE · **Depende de**: HU-11, HU-14, HU-23, HU-24, HU-33, HU-34
**Entrada**: «Como cliente, quiero instalar la app y ver mis compras, avisos y parte del catálogo sin conexión. Criterio: instalable en Android; en modo avión abre y muestra pedidos, notificaciones y catálogo visto.»

## Cobertura del criterio de aceptación

| Parte del criterio | Cubierta aquí | Etapa |
|---|---|---|
| Instalable en Android | Sí | 1 |
| En modo avión abre | Sí | 2 |
| Muestra catálogo visto | Sí | 2 |
| Muestra pedidos | Sí, solo lectura | 3 |
| Muestra notificaciones | **No: bloqueado por HU-35** | ninguna |
| Web Push (principio IV) | **No: HU-35** | ninguna |

**HU-39 no puede quedar «Hecha» con este alcance.** Al terminar las tres etapas queda «En progreso» hasta que exista la bandeja de HU-35, se guarde sin conexión y pasen las tareas `[MANUAL]`. HU-35 declara que su parte push depende del service worker de HU-39: la etapa 2 la desbloquea.

## Estado de partida (2026-12-04)

No hay manifiesto ni service worker en producción. Existen los tres iconos en `public/iconos/`, `theme-color` en `index.html`, `no-cache` en nginx para `/sw.js` y `/manifest.webmanifest`, y el carrito en IndexedDB. La app no se monta hasta que termina `sesion.renovar()` (`src/main.ts`): con red lenta se queda en blanco.

## Escenarios de usuario y pruebas *(obligatorio)*

Cada etapa se publica por separado y deja la tienda utilizable.

### Etapa 1 - Instalar la app y saber que no hay red (P1)

1. **Dado** Chrome en Android sobre la URL de producción, **Cuando** la usuaria abre el menú, **Entonces** puede instalar la app, con nombre «BlackHellHeim» y el icono del monograma (sin recorte en el icono adaptable).
2. **Dado** la app instalada, **Cuando** se abre, **Entonces** se muestra sin barra del navegador (`standalone`) y con fondo y tema `#0B0B0D`.
3. **Dado** la app abierta, **Cuando** el dispositivo pierde la red, **Entonces** aparece un aviso visible «Sin conexión», anunciado a lectores de pantalla y no distinguido solo por color; al volver la red desaparece.
4. **Dado** la producción publicada, **Cuando** se pide `/manifest.webmanifest`, **Entonces** responde 200 con `Content-Type: application/manifest+json` y `Cache-Control: no-cache`.

*No cubre*: abrir la app sin red.

### Etapa 2 - Abrir sin red y ver el catálogo visto (P1)

1. **Dado** una visita previa con red, **Cuando** se abre la app (o una ruta como `/catalogo/x`) en modo avión, **Entonces** carga la interfaz.
2. **Dado** playeras vistas con red, **Cuando** se abre `/catalogo` sin red, **Entonces** se ven las guardadas, con «Guardado el <fecha>», sin filtros ni paginación.
3. **Dado** una ficha vista con red, **Cuando** se abre sin red, **Entonces** se ve con sus datos e imágenes guardadas y la fecha, y «Agregar al carrito» deshabilitado con el motivo.
4. **Dado** una pantalla o ficha no guardada, **Cuando** se abre sin red, **Entonces** se explica que no está disponible y se enlaza a lo que sí.
5. **Dado** una versión nueva publicada, **Cuando** la app la detecta, **Entonces** muestra «Hay una versión nueva» con «Actualizar»; no recarga sola, y el carrito se conserva.
6. **Dado** cualquier petición a `/api/` (acceso, renovación, pago, checkout, carrito, pedidos, administración), **Cuando** se hace, **Entonces** el service worker no la responde ni la guarda.

### Etapa 3 - Mis pedidos sin red (P1)

1. **Dado** una usuaria que vio su lista y algún detalle con sesión, **Cuando** abre la app sin red, **Entonces** ve «Sin conexión · datos guardados de la última cuenta usada en este dispositivo», la lista guardada y los detalles visitados, con «Guardado el <fecha>».
2. **Dado** ese estado, **Cuando** mira un pedido, **Entonces** es solo lectura: sin pagar y sin domicilio (se indica que se ve con conexión).
3. **Dado** un pedido no visitado, **Cuando** lo abre sin red, **Entonces** se explica que ese detalle no está guardado.
4. **Dado** red lenta o nula, **Cuando** abre la app, **Entonces** las pantallas públicas se pintan sin esperar a la sesión, y `/pedidos` muestra lo guardado como máximo a los 3 s.
5. **Dado** el cierre de sesión, un 401 al renovar o el inicio de sesión de otra cuenta, **Cuando** ocurre, **Entonces** se borran los datos personales guardados antes de mostrar nada más.
6. **Dado** el estado sin conexión, **Cuando** pulsa «Borrar datos de este dispositivo», **Entonces** se borran.
7. **Dado** que vuelve la red, **Cuando** la sesión se confirma, **Entonces** los datos se vuelven a pedir y desaparece el estado sin conexión.

### Casos límite

- `navigator.onLine` dice «en línea» sin salida real: la vista guardada se activa por el fallo de la petición (sin respuesta o 5xx), no solo por ese indicador.
- 401, 403 y 404 nunca muestran datos guardados; un 404 de un pedido borra su copia.
- Falla `GET /auth/yo`: sin id de usuaria no se guarda ni se lee nada.
- IndexedDB no disponible o llena: la tienda funciona solo en línea, sin error bloqueante.
- Dos pestañas: el borrado se propaga y una respuesta atrasada no vuelve a escribir datos de la cuenta anterior.
- Inicio de sesión o cierre con la renovación inicial en vuelo: el resultado atrasado se descarta.
- Cierre de sesión sin red: se borra lo local y el cierre en el servidor se completa en el siguiente arranque con red, antes de renovar.
- Sin red no se puede comprar ni pagar; el carrito local se conserva.

## Requisitos *(obligatorio)*

### Etapa 1

- **FR-001**: `public/manifest.webmanifest` con `name` y `short_name` «BlackHellHeim», `id`, `start_url` y `scope` `/`, `lang` `es-MX`, `display` `standalone`, `background_color` y `theme_color` `#0B0B0D`, y los iconos 192, 512 y maskable 512 existentes; enlazado en `index.html`.
- **FR-002**: nginx sirve el manifiesto como `application/manifest+json`, conservando `no-cache` y las cabeceras de seguridad.
- **FR-003**: Aviso «Sin conexión» global y accesible.

### Etapa 2

- **FR-004**: Service worker con `vite-plugin-pwa` (Workbox) que precachea solo archivos del `dist` (HTML, JS, CSS, fuentes latinas, iconos, manifiesto), con respaldo de navegación a `index.html`.
- **FR-005**: El service worker MUST NOT tener ruta de caché para `/api/` ni aplicar el respaldo de navegación a `/api/`. La única caché en ejecución es la de imágenes del catálogo.
- **FR-006**: Imágenes de `*.blob.core.windows.net/arte/`: `StaleWhileRevalidate`, máximo 30 entradas, 30 días, purga si falta cuota.
- **FR-007**: Datos del catálogo visto en IndexedDB desde la aplicación: máximo 100 resúmenes y 30 fichas; se descartan las más antiguas.
- **FR-008**: Actualización en modo `prompt` con aviso accesible.
- **FR-009**: Reversión (`selfDestroying`) ensayada en local antes de la primera publicación con service worker.

### Etapa 3

- **FR-010**: Pedidos en IndexedDB por id de usuaria, con lista de campos permitidos (plan, D8). MUST NOT guardarse domicilio, token, correo, rol ni nada de administración.
- **FR-011**: Máximo 100 resúmenes y 50 detalles; caducan a los 30 días sin refrescarse.
- **FR-012**: Borrado total de datos personales en cierre de sesión, 401 al renovar, cambio de usuaria, caducidad y a petición.
- **FR-013**: La app se monta sin esperar a la renovación; solo las rutas protegidas la esperan, y las dos de pedidos como máximo 3 s. La petición de renovación MUST NOT abortarse.
- **FR-014**: Estado «sin conexión, última usuaria conocida»: guarda su id, nunca el token; permite solo `/pedidos` y `/pedidos/:id` en lectura local. Checkout, cuenta y administración no se abren.

### Transversales

- **FR-015**: Ningún token en cachés, IndexedDB ni `localStorage` (principio V).
- **FR-016**: Las vistas de administración no guardan nada (HU-38, D4 y D5).
- **FR-017**: README con la prueba en modo avión y la reversión.

### Fuera de alcance

Bandeja de notificaciones, Web Push, `push` y `notificationclick` (HU-35); comprar o modificar sin red; sincronización en segundo plano; carrito de cuenta sin conexión; botón propio de «Instalar»; capturas e iconos nuevos; iOS como plataforma verificada.

## Criterios de éxito

- **SC-001**: Instalable en un Android real desde producción (`[MANUAL]`).
- **SC-002**: En modo avión, tras una visita con red, abre y muestra catálogo y pedidos vistos (`[MANUAL]`).
- **SC-003**: 0 respuestas de `/api/` en Cache Storage; 0 tokens y 0 domicilios en Cache Storage e IndexedDB.
- **SC-004**: Con la renovación sin responder, las pantallas públicas se pintan sin esperar.

## Supuestos

- Producción es de un solo origen con HTTPS (HU-25).
- El Blob no envía CORS: sus imágenes llegan al service worker como respuestas opacas.
- HU-23, HU-24, HU-33 y HU-34 siguen «En progreso» en el backlog, pero su código está integrado.
