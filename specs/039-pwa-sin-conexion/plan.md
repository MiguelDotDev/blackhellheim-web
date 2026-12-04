# Plan de implementación: PWA instalable y consulta sin conexión (HU-39)

**Rama**: `sprint/11` · **Spec**: [spec.md](./spec.md) · **Reescrito**: 2026-12-04 · **Bloqueado parcialmente por**: HU-35 (avisos y push)

## Resumen

Tres etapas publicables por separado: (1) manifiesto y aviso de sin conexión; (2) service worker solo para interfaz e imágenes, y catálogo visto; (3) pedidos sin conexión y arranque sin bloqueo.

## Decisiones (aprobadas el 2026-12-04)

### Etapa 1

- **D1 Manifiesto estático** en `public/`, no generado por el plugin (`manifest: false` en la etapa 2): se publica sin dependencias.
- **D2 Tipo de contenido**: el `mime.types` de `nginxinc/nginx-unprivileged:1.29-alpine` no incluye `webmanifest` (comprobado en la imagen local), así que saldría con el tipo por defecto. Se añade `default_type application/manifest+json;` en `location = /manifest.webmanifest`. El despliegue comprueba la cabecera con `curl`.
- **D3 Aviso**: `widgets/aviso-conexion`, con `navigator.onLine` y los eventos `online`/`offline`, en `App.vue`.

### Etapa 2

- **D4 Workbox `generateSW`** con `registerType: 'prompt'` (sin `skipWaiting` automático ni `clientsClaim`) y un solo `sw.js` (`inlineWorkboxRuntime`). Registro propio con `workbox-window` en `src/aplicacion/pwa.ts`: el de `virtual:pwa-register` recarga todas las pestañas que vieron el aviso. La etapa 2 se publica en dos partes: 2a (interfaz, actualización, reversión) y 2b (imágenes y catálogo: D5, D6). Precaché por patrón sobre `dist`, solo fuentes `latin` y `latin-ext` (hoy `dist` pesa ~550 kB). `navigateFallback: '/index.html'`, `navigateFallbackDenylist: [/^\/api(\/|$)/]`, `cleanupOutdatedCaches`. Ninguna regla de ejecución coincide con `/api/`. HU-35 decidirá si pasa a `injectManifest` o usa `importScripts` para `push`.
- **D5 Imágenes opacas**: `StaleWhileRevalidate`, `cacheableResponse: { statuses: [0, 200] }`, `maxEntries: 30`, 30 días, `purgeOnQuotaError`. Con respuesta opaca no se distingue un error de un acierto: `SWR` lo corrige en la siguiente visita con red (`CacheFirst` lo dejaría fijo). Chrome infla la cuota de cada respuesta opaca (del orden de MB), de ahí el límite bajo. Alternativa mejor, no incluida: CORS en el Blob (`[MANUAL]` en Azure) más `crossorigin="anonymous"` en las imágenes.
- **D6 Catálogo en IndexedDB**, escrito por la aplicación al recibir respuestas correctas; base `bhh-sin-conexion`, separada de `bhh-carrito`. Se lee solo si la consulta falla sin respuesta o con 5xx. Es público: no se borra al cerrar sesión. Las dos consultas del catálogo usan `cache: 'no-cache'`: sin eso, la caché HTTP (`max-age=60`) respondía sin red como si fuera actual. Un 404 de una ficha borra su copia.
- **D7 Reversión**: ver «Si el service worker falla en producción».

### Etapa 3

- **D8 Campos guardados** (lista de permitidos, construidos uno a uno; un campo nuevo del contrato no se guarda solo):

| Registro | Campos |
|---|---|
| Resumen | `id`, `creadoUtc`, `estado`, `totalMxn`, `lineas`, `piezas` |
| Detalle | `id`, `estado`, `creadoUtc`, `pagadoUtc`, `subtotalMxn`, `envioMxn`, `totalMxn`, `metodoEnvioNombre`; por línea `disenoSlug`, `disenoNombre`, `varianteId`, `color`, `talla`, `cantidad`, `precioUnitarioMxn` |
| Meta | `usuarioId`, `guardadoEn`, `cierrePendiente` |

  Fuera: **domicilio completo** (destinatario, teléfono, dirección: sensible y no hace falta para consultar una compra), `codigoCreadora`, correo, rol y token. Los importes se muestran tal como llegaron, con fecha (principio III). Sin conexión la lista es única, sin paginación.
- **D9 Propiedad y borrado**: cada escritura comprueba en la misma transacción que `meta.usuarioId` es la usuaria con sesión; si difiere, se vacía antes de escribir. El borrado vacía los almacenes personales (no borra la base, que podría quedar bloqueada por otra pestaña) y avisa por `BroadcastChannel`. Disparadores: cierre de sesión, 401 al renovar, id distinto, 30 días sin refrescar, botón. La orquestación vive en `aplicacion/proveedores/sin-conexion.ts` porque una entidad no importa otra.
- **D10 Arranque**: `main.ts` monta sin esperar. El store de sesión expone la promesa de la renovación inicial y su resultado (`confirmada` | `anonima` | `sin-respuesta`; esto último es cualquier fallo distinto de 401). La guardia la espera en rutas protegidas; en `pedidos` y `pedido` con tope de 3 s y, si hay usuaria guardada, deja pasar en modo lectura. Las demás rutas protegidas muestran «Comprobando tu sesión…» hasta la respuesta. La petición **no se aborta**: el refresh es rotativo y abortarla podría perder la cookie nueva y revocar la familia (HU-13).
- **D11 Carreras**: el store lleva un contador de generación; `acceder` y `cerrarSesion` lo avanzan y una renovación atrasada no limpia ni repone la sesión. `conectarCarrito` se encadena a la renovación; `carrito.cargar()` se llama de inmediato.
- **D12 Cierre sin red**: hoy `cerrarSesion` sin red limpia la memoria, pero la cookie HttpOnly sigue viva y el siguiente arranque vuelve a entrar. Se guarda `cierrePendiente` y se llama a `/auth/cerrar-sesion` antes de renovar. Mientras haya cierre pendiente no se renueva.
- **D13 Administración**: nada de `PedidoAdmin` se guarda; una prueba de arquitectura impide que las páginas de administración importen el almacén. Una cuenta administradora guarda solo sus propias compras vistas en `/pedidos`.

## Etapas: criterios, riesgos y publicación

| Etapa | Se acepta cuando | Riesgos | Reversión |
|---|---|---|---|
| 1 | Escenarios 1.1-1.4; CI en verde; cabecera correcta en producción; instalada en Android | Bajo. Sin service worker Chrome puede no ofrecer la instalación automática (queda el menú); la app instalada no abre sin red | Revertir el commit y redesplegar |
| 2 | Escenarios 2.1-2.6; `/api/` fuera de Cache Storage; actualización y reversión ensayadas en local | **Alto**: el worker persiste en los dispositivos; cuota por respuestas opacas; versión vieja si se ignora el aviso | `selfDestroying` (abajo) |
| 3 | Escenarios 3.1-3.7; 0 domicilios y tokens en IndexedDB; SC-004 | **Alto**: toca sesión, guardia y arranque; datos visibles a otra persona en un equipo compartido | Revertir el commit conservando un vaciado de la base (R-4) |

## Si el service worker falla en producción

- **No sirve** volver a la imagen anterior sin service worker: un `sw.js` que responde 404 no desinstala el ya registrado.
- **Reversión**: poner `selfDestroying: true` en `VitePWA` (una línea), conservando el nombre `sw.js`, y publicar por la cadena normal. El worker nuevo se activa sin pedir permiso, se desregistra, borra las cachés y recarga las pestañas. No toca IndexedDB (carrito a salvo). Este comportamiento se verifica con la versión instalada (T013).
- **Alcance**: cada dispositivo, cuando vuelva a abrir la tienda con red. Mientras tanto sigue con lo precacheado.
- **Depende** de que `sw.js` siga con `no-cache` (ya probado en `tests/despliegue/nginx.test.ts`).
- **Pantalla en blanco**: el aviso de actualizar no se vería; `selfDestroying` no lo necesita.
- **Plazo**: la reversión exige pasar `sprint/11` → `developer` → `release` → `main` con aprobación.
- **En un solo dispositivo**: ajustes del sitio → borrar datos (borra también el carrito local).

## Pruebas

| Automáticas (Vitest, CI) | Manuales (`[MANUAL]`, Android y producción) | No verificable con lo disponible |
|---|---|---|
| Manifiesto y enlace; iconos existen y miden lo declarado | Instalar; icono adaptable; apertura `standalone` | Instalación en iOS y otros navegadores |
| Plantilla nginx con el tipo | `curl -I` en producción (también en el flujo de despliegue) | |
| Avisos de conexión y de versión nueva (módulo virtual simulado) | Actualizar de una versión publicada a la siguiente | Cuándo revisa cada navegador la versión nueva |
| `sw.js` generado: sin `/api` en caché, denylist, límites | Modo avión; Cache Storage e IndexedDB por depuración remota | Comportamiento real de Workbox en jsdom |
| Almacenes con `fake-indexeddb`: límites, campos, borrado, cambio de usuaria, carreras | Cambio de cuenta, cierre sin red, red lenta | Consumo real de cuota por respuestas opacas; desalojo del almacenamiento por el sistema |
| Arranque y guardia con renovación sin respuesta, 401, 5xx o tardía | Retorno de Stripe con la app instalada | Notificaciones y push (HU-35) |

## Verificación de la constitución

I, II, III, V, VI, VII, VIII, IX, X y XI cumplen (XI: ver T001 sobre commits por etapa). **IV cumple en parte**: faltan avisos sin conexión y Web Push (HU-35). Por FR-005, el catálogo sin conexión vive en IndexedDB y no en caché de la API.

## Licencias (principio VIII)

Consultadas en npm el 2026-12-04, instalando en una copia temporal sin tocar el repo:

| Paquete | Versión | Licencia | Uso |
|---|---|---|---|
| `vite-plugin-pwa` | 2.0.0 (admite Vite 8, Node ≥ 20.19) | MIT | desarrollo |
| `workbox-build` | 7.4.1 | MIT | desarrollo; su código va en `sw.js` |
| `workbox-window` | 7.4.1 | MIT | ejecución (registro) |
| `fake-indexeddb` | ya instalado (6.2.x) | Apache-2.0 | pruebas |

Árbol añadido (310 paquetes): 278 MIT, 15 ISC, 5 Apache-2.0, 6 BSD, 4 BlueOak-1.0.0, 1 `MIT OR CC0-1.0` y `caniuse-lite` (CC-BY-4.0, datos, solo compilación). Todas libres. `npm audit`: añade 2 avisos moderados (`vite-plugin-pwa` y `workbox-build`, por `glob`, solo compilación); el crítico de `cross-spawn` ya existe hoy sin ellas. 2.0.0 es una versión mayor reciente (2026-10-03).

## Estructura

```text
public/manifest.webmanifest                      (E1)
nginx/default.conf.template, despliegue.yml      (E1)
src/widgets/aviso-conexion/                      (E1)
vite.config.ts, src/aplicacion/pwa.ts            (E2)
src/widgets/aviso-version/                       (E2)
src/compartido/lib/almacen-local.ts              (E2)
src/entidades/producto/api/local.ts              (E2)
src/entidades/pedido/api/local.ts                (E3)
src/entidades/sesion/, src/aplicacion/{arranque,enrutador,proveedores/sin-conexion}.ts  (E3)
```

No se crea `src/sw/`: `generateSW` no lo necesita.

## Riesgos

- **R-1**: Worker defectuoso persistente (ver arriba).
- **R-2**: Equipo compartido: si A no cierra sesión, quien abra la app sin red ve las compras de A (sin domicilio) hasta 30 días.
- **R-3**: Montar sin esperar la sesión cambia un supuesto de varias pantallas; se auditan las que leen `sesion.activa` una sola vez y las que no tienen guardia (`/pago/resultado`, `/carrito`, `/acceso`).
- **R-4**: Al revertir la etapa 3 desaparece el código que borraba los pedidos: la reversión debe conservar un vaciado de `bhh-sin-conexion`.
- **R-5**: HU-38 se trabaja en paralelo en `sprint/09`; puede haber conflictos en `App.vue`, enrutador o README al integrar.
- **R-6**: El sprint 11 termina el 2026-12-04 y HU-41 depende de HU-39.
