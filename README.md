# BlackHellHeim · web

PWA de la tienda BlackHellHeim (Vue 3, TypeScript, Vite, Pinia, Vue Router y Tailwind) con arquitectura Feature-Sliced Design en español.

## Requisitos

- Node 24 (`nvm use` lee `.nvmrc`) y npm.

## Comandos

```bash
npm ci               # instala las dependencias
npm run dev          # servidor de desarrollo
npm run lint         # ESLint, incluye las reglas de capas
npm run type-check   # vue-tsc
npm run test         # Vitest (incluye axe sobre todas las rutas: tests/accesibilidad)
npm run build        # compilación de producción
```

## Ambientes

| Ambiente | Archivo | `VITE_API_URL` | Para qué |
|---|---|---|---|
| desarrollo | `.env.development` | `http://localhost:4010` | servidor mock (`npm run dev`) |
| prueba | `.env.test` | `http://localhost:5068` | API real local (`npm run test`, `npm run build:test`) |
| producción | `.env.production` | `/api` | mismo origen tras nginx (`npm run build`) |

Valores personales: `.env.development.local` (ignorado por git). Regla: nada secreto en `VITE_*`; el repositorio es público.

La guía de capas y de reglas de importación está en [`src/LEEME.md`](src/LEEME.md).

## Cliente de API y mock

- `npm run api:generar` regenera `src/compartido/api/generado/esquema.d.ts` desde `specs/038-admin-pedidos/contratos/openapi.json` (copia del backend; no se edita aquí). Una prueba falla si los tipos versionados no corresponden al contrato.
- `npm run mock` levanta el mock en `http://localhost:4010` (otro puerto con `MOCK_PUERTO`). Responde `GET /salud`, `GET /salud/base`, `GET /tiendas/{codigo}` (`MEX` existe), el catálogo (ver abajo) y la autenticación (ver abajo).
- Para trabajar sin backend usa dos terminales: `npm run mock` y `npm run dev`.
- Actualizar el contrato: copia el nuevo `openapi.json` del backend, ejecuta `npm run api:generar`, corrige `mock/respuestas.ts` si `npm run type-check` o `tests/api/mock-cobertura.test.ts` fallan, y haz commit de ambos.
- Uso en código: `import { crearClienteApi } from '@/compartido/api'`.

## Sesión y mock de autenticación (HU-14)

- Operaciones del contrato: `POST /auth/registro`, `/auth/inicio-sesion`, `/auth/renovar`, `/auth/cerrar-sesion` y `GET /auth/yo`.
- El token de acceso vive solo en memoria (`useSesion` de `@/entidades/sesion`); el refresh viaja en cookie HttpOnly. Al cargar, `arrancar()` intenta una renovación silenciosa.
- Para peticiones autenticadas usa `crearApiConSesion()` (`@/aplicacion/proveedores/api`): añade `Authorization` y, ante 401, renueva una sola vez y repite.
- Rutas privadas: `meta: { requiereSesion: true }` o `meta: { rol: 'Administrador' }`; llevan a `/acceso?destino=…`.
- Mock: contraseña de al menos 8 caracteres; los datos viven en memoria (se pierden al reiniciar). La cabecera `x-mock-token: caducado` fuerza 401 en `GET /auth/yo`. CORS con credenciales para `http://localhost:5173` (cambia con `MOCK_ORIGENES`, separados por comas).
- Hook de «sesión iniciada»: `useSesion().alIniciarSesion(fn)`.

## Catálogo y detalle (HU-23)

- Rutas públicas `/catalogo` (filtros y página en la dirección) y `/catalogo/:slug`. Sin cuenta.
- El listado usa `GET /catalogo/playeras` y el detalle `GET /catalogo/playeras/{slug}`. El precio se muestra tal cual lo envía el backend; una prueba impide hacer cuentas con él.
- El mock sirve la playera `playera-de-prueba-colorida` con datos copiados de producción (`mock/catalogo.ts`).
- Limitaciones: la tarjeta usa `imagenUrl` (el API aún no trae portada con mockup); color y talla se filtran escribiendo el nombre; agregar y comprar piden elegir color y talla.

## Instalación y uso sin conexión (HU-39, etapas 1 y 2)

`public/manifest.webmanifest` permite instalar la tienda y un aviso indica cuando no hay red. Un service worker guarda la interfaz y hasta 30 imágenes del catálogo (30 días): tras una visita, la app **abre sin red**. Nada de `/api` pasa por él. La app guarda en IndexedDB (`bhh-sin-conexion`) las playeras vistas (100 en la lista, 30 fichas): sin respuesta del servidor o con 5xx se muestran con su fecha y aviso de que precio y disponibilidad pueden haber cambiado; desde una ficha guardada no se puede agregar ni comprar. Se conservan al cerrar sesión (son públicas). Todavía no hay pedidos guardados. Prueba en el teléfono: abrir la tienda dos veces, ver el catálogo y una ficha, activar el modo avión y volver a abrirlos. El service worker solo se registra en compilaciones (`npm run build`), no en `npm run dev`. Actualización y reversión: [`docs/despliegue-azure.md`](docs/despliegue-azure.md).

## Despliegue

Accesibilidad y rendimiento: medición, recorrido por teclado y lo pendiente en [`docs/calidad/accesibilidad.md`](docs/calidad/accesibilidad.md).

Imagen Docker (nginx) y despliegue a Azure desde `main`: ver [`docs/despliegue-azure.md`](docs/despliegue-azure.md).

## Integración continua

`.github/workflows/ci.yml` corre en cada push y pull request hacia `main`, `release`, `developer` y `sprint/**`. Son cuatro controles independientes: `verificar (lint)`, `verificar (type-check)`, `verificar (test)` y `verificar (build)`. Usa permisos de solo lectura, sin secretos, y acciones fijadas por SHA.

- **Leer un fallo**: en la pestaña Actions abre el control en rojo; solo falla el que corresponde.
- **Reproducir en local**: `npm ci` y luego el comando del control, por ejemplo `npm run lint`.
- **Exigirlos**: en Settings → Branches, protege `main`, `release` y `developer` exigiendo pull request y los cuatro controles.

## Panel de diseños (HU-18)

Rutas `/admin/disenos`, `/admin/disenos/nuevo` y `/admin/disenos/:id` (rol Administrador). El formulario sube arte PNG, avisa si ≥ 85 % de los píxeles opacos son oscuros y hay prenda negra elegida, y guarda con `If-Match` (412 → aviso de conflicto). Con el mock, un correo `admin@…` se registra como Administrador. Pendiente de confirmar con el backend: resolución mínima y límite de imágenes (valores provisionales en `lib/validar-archivo.ts`).

## Administración de pedidos y ventas (HU-38)

- Rutas `/admin/pedidos`, `/admin/pedidos/:id` y `/admin/ventas` (rol Administrador). «Marcar como entregado» solo aparece en `Enviado` y pide confirmación.
- El domicilio solo se pide en el detalle y no se guarda; las peticiones usan `cache: 'no-store'`.
- Mock: `admin@…` es administradora y `historial@…` nace con pedidos; `x-mock-fallo: 404|409|429|500|503|red` fuerza fallos.
- Límite: en producción nada llega a `Enviado` hasta la HU-32.

## Checkout (HU-27)

- Ruta `/checkout` con sesión (`/acceso?destino=/checkout`). Con el carrito vacío lleva al catálogo; con líneas sin existencia o sin unir, pide volver al carrito.
- El domicilio sigue el contrato (destinatario, teléfono de 10 dígitos, calle con número y colonia, ciudad, estado y C.P.) y vive solo en memoria.

- La cotización (`POST /envios/cotizar`) se pide al pasar al envío y se repite si cambian el domicilio o el carrito.
- «Ver resumen del pedido» crea el pedido (`POST /pedidos`) y muestra los importes del servidor. La `Idempotency-Key` se reutiliza mientras no cambien carrito, domicilio ni envío. El API vacía el carrito. «Pagar» (HU-29, abajo) inicia el pago.

## Pago (HU-29)

- «Pagar» llama a `POST /pedidos/{id}/pago` y redirige a la dirección devuelta, solo si es `https:`. Sin `stripe.js` ni claves. Antes de redirigir relee el pedido: si el total cambió, lo muestra y pide pulsar otra vez.
- `/pago/resultado?pedido=<id>` y `/pago/cancelado?pedido=<id>` toman el estado solo de `GET /pedidos/{id}` (con sesión). En resultado, un pedido `PendientePago` se reconsulta a 1, 2, 4 y 8 s.
- Las URLs de retorno se configuran en el API (`Stripe__UrlExito`, `Stripe__UrlCancelacion`); falta apuntarlas a esas dos rutas.
- Mock: la dirección de pago es ficticia (`.invalid`), así que se vuelve escribiendo la ruta. `x-mock-fallo: 400|409|502|503|504` en el pago; `x-mock-estado: Pagado` en `GET /pedidos/{id}` cambia el estado del pedido.

## Detalle del pedido (HU-33)

- Ruta `/pedidos/:id` con sesión; todo sale de `GET /pedidos/{id}`. Un pedido ajeno o inexistente muestra el mismo mensaje.
- Todavía no hay guía ni seguimiento (el API no los publica).
- Código de creadora (HU-31): campo opcional en el paso de envío del checkout (no cambia importes; entra en la `Idempotency-Key`), visible en el resumen y en el detalle del pedido. La administradora crea y lista códigos en `/admin/creadoras`; editar o desactivar se hace por SQL. El mock trae `ANA10` (activo) y `VIEJO1` (inactivo).
- Mock: registrar un correo `historial@…` crea pedidos de ejemplo en todos los estados.

## Historial de pedidos (HU-34)

- Ruta `/pedidos` con sesión; la página va en la dirección (`?pagina=2`) y una fuera de rango lleva a la última. «Mis pedidos» aparece en el encabezado con sesión.
- Los pedidos pendientes se pueden pagar desde el detalle y desde cada fila (mismas reglas que HU-29).
- Mock: con un correo `historial@…` hay 23 pedidos; con cualquier otro, ninguno hasta crear uno. `x-mock-fallo: 502|503|504` y `x-mock-token: caducado` fuerzan fallos.

## Lista de deseos (HU-36)

- Corazón en el catálogo y la ficha; sin sesión lleva a `/acceso` y regresa. Página `/deseos` (con sesión): quitar, estado vacío y paginación de 12. Máximo 100; una playera retirada deja de aparecer.
- Sin conexión los corazones y «Quitar» se deshabilitan; la lista no se guarda.
- Contrato propio en `specs/036-lista-deseos/contratos/openapi.yaml` (lo genera `npm run api:generar`). Mock: `x-mock-fallo: 404|409|500`.

## Reseñas (HU-37)

- En la ficha: resumen, lista paginada y, con sesión, formulario y «Mi reseña» (editar, borrar, aviso si está oculta). Solo compradoras verificadas: el API responde 403 al guardar.
- Moderación en `/admin/resenas` (rol Administrador): filtro por ocultas, ocultar y mostrar.
- Sin conexión el formulario y los botones se deshabilitan; las reseñas no se guardan en cachés.
- Contrato en `specs/037-resenas/contratos/openapi.yaml`. Mock: solo `compradora@…` puede reseñar; `x-mock-fallo: 429` fuerza el límite.

## Privacidad y CFDI (HU-44, diferidos)

La web **no** tiene aviso de privacidad vigente ni emite facturas. `specs/900-…` y `specs/901-…` están fuera de alcance, con plantillas de ejemplo en `docs/legal/`. Lo que guarda el navegador: `specs/044-specs-diferidos/inventario-navegador.md`.

## Carrito (HU-24)

- Sin sesión, el carrito vive en IndexedDB (`bhh-carrito`) y solo guarda `disenoSlug`, `varianteId` y cantidad (1 a 10, hasta 20 líneas); además del nombre, color y talla como texto para mostrar (no se envían al API); nunca precios. Si el navegador no deja guardar, vive en memoria.
- `fake-indexeddb` (Apache-2.0) es dependencia solo de pruebas.
- Con sesión se usa el carrito del servidor. Al iniciar sesión (y al abrir la web con sesión, si quedó algo) el local se envía a `POST /carrito/fusionar` y se vacía solo tras una respuesta correcta. **La fusión suma y no es idempotente:** si se pierde la respuesta, el reintento puede duplicar cantidades.
- Página `/carrito` (pública) y contador de líneas en el encabezado. Sin sesión, nombre y precio unitario se piden al catálogo y se marcan «se confirma al iniciar sesión».
- «Agregar al carrito» en el detalle suma 1 unidad de la variante elegida. «Comprar ahora» suma 1 unidad y lleva a `/checkout` (HU-27).
- Forzar fallos en el mock: la cabecera `x-mock-fallo: 502`, `503` o `504` hace fallar las rutas de carrito, envío, pedidos y pago (con sesión). La web no la envía sola: añádela a mano, por ejemplo `curl -H 'Authorization: Bearer <token>' -H 'x-mock-fallo: 503' http://localhost:4010/carrito`.
