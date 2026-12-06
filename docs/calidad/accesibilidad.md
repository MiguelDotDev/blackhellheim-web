# Accesibilidad y rendimiento (HU-41, medición parcial)

Fecha: 2026-12-05. Google Chrome for Testing 159.0.8154.6 (Playwright 1255) y Lighthouse 12.8.2, contra la imagen Docker local (nginx) y la API simulada (`mock/`), con el service worker bloqueado. Imágenes reales del Blob. Herramientas instaladas solo en una carpeta temporal; en el repositorio solo `axe-core` 4.14.1 (MPL-2.0, sin dependencias), como dependencia de desarrollo.

Esta pasada completa la de 2026-12-04 (Lighthouse, accesibilidad 100 en 12 pantallas), que no se repite.

## axe sobre todas las rutas

64 páginas y estados: cada ruta sin sesión, con sesión de clienta (con pedidos, deseos, carrito y reseña) y como administradora, más los estados que no se alcanzan solo navegando (acceso con errores, checkout en sus tres pasos y con errores, ficha con reseña en edición, diálogo de entrega, carrito con línea). Reglas completas de axe 4.14.1, incluidas las experimentales y de buenas prácticas.

| | Antes | Después |
|---|---|---|
| Páginas con violaciones | 28 de 64 | 0 de 64 |
| Violaciones | 28 | 0 |

Única violación: `label-content-name-mismatch` (serious) en el enlace al carrito del encabezado, en las 28 páginas donde el carrito tiene líneas. El texto visible («Carrito 2») llegaba sin espacio («Carrito2») y no coincidía con el nombre accesible («Carrito, 2 playeras distintas»). Se añadió el espacio en `IconoCarrito.vue` (prueba en `IconoCarrito.test.ts`). Ninguna exención.

Rutas cubiertas: `/`, `/catalogo`, `/catalogo/:slug` (con reseñas, formulario y estrellas), `/carrito`, `/checkout`, `/acceso`, `/pago/resultado` (con y sin `?pedido=`), `/pago/cancelado` (ídem), `/pedidos`, `/pedidos/:id`, `/deseos`, `/cuenta`, `/sin-permiso`, 404, `/admin/disenos`, `/admin/disenos/nuevo`, `/admin/disenos/:id`, `/admin/creadoras`, `/admin/pedidos`, `/admin/pedidos/:id`, `/admin/ventas`, `/admin/resenas`.

Quedan como pruebas en `tests/accesibilidad/rutas.test.ts` (axe en jsdom sobre la app completa, 25 rutas × sesión; sin la regla de contraste, que jsdom no calcula: la cubre `tests/marca/contraste.test.ts`).

## Anchos de 375 px y 320 px y objetivos táctiles

Medido en las mismas 64 páginas y estados, a 375 y a 320 px.

| | Antes | Después |
|---|---|---|
| Desborde horizontal a 375 px | 2 páginas (+6 px): `/admin/disenos/nuevo` y `/admin/disenos/:id` (campo de archivo) | 0 |
| Desborde horizontal a 320 px | 17 páginas: formularios de acceso (+6 px, 16 páginas y el estado con errores) y formulario de diseño (+61 px) | 0 |
| Controles menores de 44 px (fuera de frases) | 13 tipos de control en más de 20 páginas | 0 |

Correcciones: rejilla de `/acceso` en una columna que puede encogerse (`grid-cols-1`); campo de archivo y su `fieldset` del formulario de diseño (`min-w-0`, `w-full`, `min-h-11`); casillas de talla con ancho mínimo de 44 px; enlaces sueltos (Quitar filtros, Volver al catálogo, Volver al inicio, nombre de la playera en el carrito y en reseñas de administración, Volver a los pedidos, errores del domicilio, Iniciar sesión, Ver el detalle del pedido) con `min-h-11`; el pie de `/pago/*` pasó de un párrafo con puntos medios a tres enlaces en línea.

Excepciones justificadas (WCAG 2.5.8, enlace dentro de una frase): «Ver el catálogo» en «Tu carrito está vacío», «Mis pedidos» en el detalle de pedido y «Ver carrito» tras «Agregaste…». Miden 20 px de alto porque van dentro del texto.

Las tablas de `/admin/pedidos` y `/admin/ventas` se desplazan dentro de su contenedor (no desbordan la página); el contenedor es enfocable por teclado y tiene nombre.

## Recorrido por teclado

- **Barrido de Tab y Shift+Tab en 56 rutas** (anónima, con sesión y administradora): 0 hallazgos. Tab alcanza todos los controles visibles (un punto por grupo de radios), Shift+Tab recorre el mismo orden en inverso, no hay ciclos ni trampas y cada elemento enfocado tiene contorno visible (`:focus-visible`, 3 px) y queda dentro de la pantalla.
- **Compra completa solo con teclado**: catálogo → ficha (Enter) → color y talla con flechas → Agregar (Enter) → carrito → cantidad con flechas → acceso → registro escrito con teclado → «Comprar ahora» → checkout: errores del domicilio (el resumen recibe el foco y su enlace lleva al campo), domicilio → envío (flechas) → resumen → botón «Pagar» alcanzado (no se pulsó: lleva a Stripe).
- **Estrellas**: son radios nativos; con las flechas la calificación pasa 4 → 5 → 1 → 5 → 1 → 5 (dan la vuelta) y el contorno es visible.
- **Diálogo de entrega**: abre con el foco en «Cancelar»; Escape y Cancelar devuelven el foco a «Marcar como entregado»; al confirmar, el foco pasa al título.

Corregido (foco que caía en `body`, cada caso con prueba):

| Dónde | Antes | Después |
|---|---|---|
| Reseñas: «Editar» | `body` | primera estrella marcada |
| Reseñas: «Cancelar» | `body` | «Editar» |
| Reseñas: guardar, borrar, sin compra, reintentar | `body` | título «Reseñas» |
| Reseñas: «Siguiente» en la última página (era `disabled`) | `body` | se queda en «Siguiente» (`aria-disabled`) |
| `/admin/resenas`: paginación y reintentar | `body` | se queda / título |
| `/deseos`, catálogo y ficha: «Reintentar» | `body` | título / «Volver al catálogo» |

Observaciones que **no** se cambiaron:

- Al abrir una ficha desde el catálogo (o el carrito desde la ficha) el foco queda en `body`; el siguiente Tab continúa desde donde estaba el enlace (en la ficha, «Volver al catálogo»). Es lo habitual en una SPA; gestionar el foco en cada cambio de ruta sería un cambio de comportamiento.
- **El carrito no tiene botón ni enlace a `/checkout`.** La compra con teclado funciona por «Comprar ahora» en la ficha, pero quien llega al carrito no tiene cómo continuar. Es un hueco funcional (no de accesibilidad) que queda fuera de esta HU: avisar para decidir.
- No hay enlace «Saltar al contenido»; axe no lo exige (hay regiones `header`, `nav` y `main`).

## Rendimiento (Lighthouse móvil, mediana de tres, compilación en nginx)

| Pantalla | Rendimiento | LCP | Bytes |
|---|---|---|---|
| Catálogo, antes | 94 | 1.8 s | 175 KB |
| Catálogo, después | 94 | 3.0 s | 357 KB |
| Ficha, antes | 82 | 4.7 s | 706 KB |
| Ficha, después | 83 | 4.6 s | 706 KB |

Accesibilidad 100 y buenas prácticas 96 en ambas, antes y después. «Antes» y «después» difieren solo en los cambios de accesibilidad de arriba: ninguno toca imágenes ni paquete, y las diferencias son ruido (en el catálogo, la imagen del Blob se descargó dentro de la medición en tres de tres pasadas «después» y no en «antes»).

No se hizo ninguna mejora de rendimiento: lo que queda es del backend o de la infraestructura.

- Ficha: la imagen principal pesa 514 KiB y Lighthouse estima 442 KiB de ahorro por entrega de imagen (tamaño y formato); el Blob sirve un PNG sin caché útil (`cache-insight`, 514 KiB). Hay que servir variantes más pequeñas y WebP desde el API/Blob.
- Se probó `fetchpriority="high"` en la imagen principal: sin efecto (la imagen no se descubre hasta que llega la ficha del API), y se descartó.
- JavaScript sin usar: 51–53 KiB. Dividir las rutas de administración ahorraría poco y añade el riesgo de un fragmento que ya no existe tras un despliegue; no se hizo. No se tocó el service worker ni las cachés.
- Las imágenes ya llevan `loading="lazy"` salvo la principal de la ficha, y su caja está reservada con `aspect-square` (CLS 0.000–0.001).

## No verificado

- Lector de pantalla real (NVDA, VoiceOver, TalkBack): solo se comprobaron nombres y roles con axe.
- Dispositivo real y Lighthouse en teléfono (T006 `[MANUAL]`); táctil real, zoom del sistema y texto grande.
- Contraste en el navegador: lo calculó axe (regla `color-contrast` incluida en las 64 páginas) y `tests/marca/contraste.test.ts` (13 pares, se añadió `error` sobre `fondo`); no se revisaron imágenes de producto.
- Firefox y Safari: solo Chromium.
- Producción: todo se midió contra la imagen local y el mock.
