# Informe del rediseño «Catedral nocturna» (rama `rediseno/gotico`)

## Resumen (10 líneas)
1. Rediseño visual oscuro y gótico, mobile-first, sobre `origin/main` (9a74357), en el worktree `../blackhellheim-web-rediseno`. No hay PR, despliegue ni toque a Azure, Printful o Stripe.
2. Nuevo sistema de diseño: tokens en `marca.css`, componentes y ornamentos en `componentes.css`, y componentes SVG propios (`BannerMarca`, `FileteMarca`, `IconoMarca`).
3. Paleta: carmesí (acción), plata hueso (enlaces/foco), violeta de vitral (detalle) sobre negros con matiz púrpura.
4. Tipografías OFL autoalojadas: Cinzel (títulos), Pirata One (logo y hero), Inter (texto). Se quitó Anton.
5. Navegación: barra inferior fija con iconos en teléfono (objetivos ≥ 44 px); en escritorio, segunda fila bajo el encabezado.
6. Portada con hero y dos banners promocionales; cabeceras con banner en catálogo y acceso; 404 y «sin permiso» con banner. Todo en CSS/SVG propio, sin imágenes de terceros.
7. El resto de pantallas hereda el tema por tokens y CSS de componentes (botones, paneles, campos, filete en el `h1`).
8. Verificado: lint, type-check, 774 pruebas (incluye axe en todas las rutas) y build pasan; sin desborde horizontal a 320 px en 19 rutas (medido en Firefox con el mock).
9. No verificado: dispositivos reales, Safari/iOS, detalle de pedido con seguimiento de envío y reseñas a ojo, ni el panel admin pantalla por pantalla.
10. Riesgo principal al publicar: service worker/caché, `theme-color` ya cambiado, e **iconos PNG de la PWA siguen con la paleta anterior** (rosa/cempasúchil).

## Concepto visual y paleta
Una catedral de noche: negros casi puros con matiz púrpura, ventanas ojivales y rosetón dibujados con SVG, filetes con rombo, esquinas de marco y un grano de película muy sutil. Acentos medidos; el carmesí nunca es texto pequeño.

| Token | Color | Uso |
|---|---|---|
| fondo / fondo-profundo | #0A080C / #050406 | página / encabezado y barra |
| tarjeta / elevada | #141118 / #1D1823 | paneles / imágenes y relieves |
| texto / texto-secundario | #ECE7EE / #A99FB3 | cuerpo |
| primario (hover) | #B01030 (#8E0C26) | botones; texto blanco encima |
| acento | #DDD5E3 | enlaces y foco (plata hueso) |
| turquesa (nombre heredado) | #A98FEA | violeta de vitral, detalles |
| sangre | #E2415C | solo ornamento y brillo |
| borde | #34293B | marcos |
| éxito / error / aviso | #52C08A / #FF7A88 / #E6B450 | estados (siempre con icono y texto) |

El token `turquesa` conserva su nombre para no tocar clases existentes, pero ahora es violeta.

## Qué cambió, pantalla por pantalla
- **Cambio visual propio (layout/banner):** portada, encabezado y navegación (todas las pantallas), catálogo (cabecera, filtros en 2 columnas en teléfono, tarjetas), ficha (botones a ancho completo en teléfono), acceso/registro, 404, sin permiso.
- **Cambio por tema heredado (tokens, botones, paneles, campos, tipografía, `h1` con filete):** carrito, checkout, historial y detalle de pedido (con seguimiento), lista de deseos, reseñas, notificaciones, cuenta, resultado de pago, avisos de sin conexión y de versión nueva, y todo el panel admin (sobrio, mismo tema).
- **No cambié:** textos funcionales, rutas, stores, API, contratos, service worker. No existen páginas legales dentro de la app (solo plantillas en `docs/legal`), así que no hay nada que rediseñar ahí.

## Decisiones
- **Dependencias nuevas:** `@fontsource-variable/cinzel` y `@fontsource/pirata-one` (ambas OFL-1.1, verificado con `npm view`; latin ≈ 26 KB y 9 KB). Se eliminó `@fontsource/anton`. No se añadió ninguna librería de JS.
- **Una sola `<nav aria-label="Principal">`:** CSS la coloca abajo en teléfono y arriba en escritorio; así no se duplican enlaces ni cambian las pruebas. En teléfono con rol admin la barra se desplaza horizontalmente dentro de sí misma (no desborda la página).
- **Etiqueta «Notificaciones» se conserva** (no «Avisos») para cumplir con el nombre accesible (WCAG 2.5.3).
- **Textos de banners** sin promesas: «Tienda alternativa», «Playeras de estética oscura y gótica, con diseños de creadoras», «Filtra por color, talla y precio». Sin precios, descuentos, envíos ni tiempos.
- **Cambio no visual mínimo:** ninguno en lógica. Solo se añadió `aria-label="BlackHellHeim, inicio"` al enlace del logo y se reorganizó el marcado del encabezado (iconos `aria-hidden` y etiquetas).
- `prefers-reduced-motion`: desactiva animaciones y transiciones globalmente. `prefers-color-scheme`: el sitio es solo oscuro (`color-scheme: dark`), sin variante clara.

## Verificación (evidencia)
Ejecutado en el worktree tras cada bloque y al final:
- `npm run lint` → sin errores.
- `npm run type-check` → sin errores.
- `npm test` → **774 passed, 1 skipped** (incluye `tests/accesibilidad/rutas.test.ts`: axe sobre todas las rutas, `tests/marca/contraste.test.ts`: pares AA con los tokens nuevos, y `tests/marca/sin-literales.test.ts`).
- `npm run build` → correcto; precache de `sw.js` de 13 entradas (≈ 505 KiB, antes 11 / 456 KiB).
- Firefox + mock, sesión de ejemplo `admin@ejemplo.test` (datos ficticios): `document.documentElement.scrollWidth` a 320 px = 320 en `/`, catálogo, ficha, carrito, checkout, acceso, pedidos, deseos, notificaciones, cuenta, admin (creadoras, pedidos, ventas, reseñas, diseños, diseño nuevo), cancelado, sin permiso y 404. Se encontró y corrigió un desborde del encabezado (374 px) antes de esa medición final.
- Capturas en `docs/rediseno/capturas/` (WebP, 288 KB en total): 375 px (10 pantallas), 360 (portada), 768 (catálogo) y 1280 (portada, catálogo, ficha, admin pedidos).

## Qué NO verifiqué
- Ningún dispositivo real ni Safari/iOS (safe-area, barra inferior con teclado abierto).
- A ojo no vi: detalle de pedido con seguimiento, reseñas, resultado de pago, formulario de diseño ni las demás pantallas admin; solo medí desborde y pasa axe en jsdom. A 768 y 1280 solo revisé las pantallas listadas arriba.
- axe corre en jsdom, que no calcula estilos reales: el contraste se cubre con la prueba de tokens, no con el render. No medí contraste del texto sobre el grano/gradientes de los banners.
- Rendimiento real (Lighthouse), service worker instalado y flujo de actualización en navegador.
- Flujos con pago, Printful o Stripe: no se tocaron ni probaron.
- Los banners usan ids de SVG generados con `useId`; no revisé duplicados con muchas instancias más allá de axe.

## Pruebas modificadas y por qué
- `tests/marca/manifiesto.test.ts`: color de tema/fondo `#0B0B0D` → `#0A080C` (nuevo tema; pedido explícito).
- `tests/marca/sin-literales.test.ts`: la lista de fuentes revisadas pasa de Anton a Cinzel y Pirata One (misma exigencia: `swap` y `woff2`).
- `src/widgets/icono-carrito/ui/IconoCarrito.test.ts`: la etiqueta ya no usa `.underline` sino `.bh-etiqueta` (la barra inferior no subraya); se mantiene `no-underline` en el enlace y el texto «Carrito 1».
- `src/compartido/ui/marca.pares.ts`: añadí pares de contraste (superficie `elevada`, `fondo-profundo`, violeta sobre tarjeta). No se borró ninguna prueba.

## Riesgos para publicar
1. **Service worker y caché:** `registerType: 'prompt'` con precache nuevo (CSS y dos fuentes distintas, sin Anton). Quien tenga la PWA verá el aviso de versión nueva; hasta aceptar, ve el diseño viejo. `cleanupOutdatedCaches` está activo. Probar la actualización en un navegador con la versión anterior instalada.
2. **`theme-color` y manifiesto:** `index.html` y `manifest.webmanifest` ahora usan `#0A080C` (verificado con la prueba). Un PWA ya instalada puede tardar en tomar el color nuevo.
3. **Iconos:** `public/iconos/*.png` y `favicon.svg` no se tocaron y conservan la paleta anterior (rosa/cempasúchil). Conviene rehacerlos con el nuevo carmesí/plata antes de publicar; la prueba de manifiesto solo valida medidas.
4. **Logo:** `LogoMarca` ahora usa Pirata One con `textLength`; `docs/diseno/logo.svg` también, pero requiere la fuente instalada si se abre fuera de la app.
5. **Fuentes:** el precache incluye `assets/*latin*.woff2`; Cinzel variable pesa ≈ 26 KB.
6. **`color-mix()`** y `:has()` ya se usaban; los navegadores muy antiguos mostrarían bordes/sombras sin brillo (el texto sigue legible).
7. **Dependencias:** `package.json` y `package-lock.json` cambian (2 altas, 1 baja).

## Pasos para revisar y, si decides, publicar
```bash
cd ~/Projects/BlackHellHeim/blackhellheim-web-rediseno
git log --oneline origin/main..rediseno/gotico      # commits de la rama
npm ci && npm run lint && npm run type-check && npm test && npm run build
npm run mock &                                      # terminal 1 (http://localhost:4010)
npm run dev                                         # terminal 2 (http://localhost:5173)
# Revisa a mano a 360, 375, 768 y 1280 px; registra admin@ejemplo.test para ver el admin.
# Capturas ya hechas: docs/rediseno/capturas/
```
Si apruebas: (1) rehacer iconos PNG y favicon; (2) probar actualización del service worker con `npm run build && npm run preview` y una versión previa instalada; (3) abrir PR de `rediseno/gotico` según el flujo de ramas del proyecto (`sprint/NN` → `developer` → `release` → `main`) con tu aprobación; no se publica nada automáticamente.


---

# Fase 2: catálogo y búsqueda

## Resumen
1. `/catalogo` rediseñado: rejilla de 2 columnas en teléfono, 3 en tablet y 4 en escritorio; tarjetas de altura pareja con imagen, nombre, «Desde», colores, corazón y botón.
2. Cada tarjeta tiene «Agregar al carrito» (nombre accesible «Agregar al carrito: <diseño>», `min-h-11`).
3. Filtros en panel retraíble, **cerrado al entrar** (botón «Filtros» con `aria-expanded`/`aria-controls` y contador). Los activos se ven siempre como chips quitables más «Quitar filtros». «Ordenar por» quedó fuera del panel y se aplica al elegir.
4. El campo «Buscar» salió de los filtros. Hay un buscador global en el encabezado (`role="search"`): campo en escritorio, lupa que despliega el campo en teléfono. Siempre lleva a `/catalogo?texto=…`.
5. En el catálogo, la búsqueda aparece como chip «Búsqueda: …»; sin resultados hay mensaje y acción «Limpiar búsqueda y filtros». Si la primera carga tarda más de 4 s, aparece «Despertando el servidor…» con «Reintentar».

## Decisión: variantes en el botón de la tarjeta
El listado (`PlayeraResumenDto`) **no trae tallas ni variantes**, solo nombre, imagen, precio «Desde» y colores. Por eso el botón no puede agregar a ciegas. Lo resolví reutilizando lo que ya hace la ficha, sin tocar el contrato ni crear llamadas nuevas:
- Al pulsar, lee la ficha del diseño con `obtenerPlayera` (la misma consulta que usa la ficha) y la guarda en la tarjeta para los siguientes clics.
- **Una sola variante disponible →** se agrega directo.
- **Varias →** se abre un selector con el mismo `SelectorVariante` de la ficha (color y talla), con «Agregar» y «Cancelar». «Agregar» valida con `motivoSinCompra` (la misma regla de disponibilidad de la ficha) y agrega con `carrito.agregar`. Lo abre una hoja sobre la barra inferior en teléfono y un panel flotante en escritorio, porque dentro de una tarjeta de 2 columnas no cabía. Escape cierra y devuelve el foco al botón.
- **Ninguna disponible →** mensaje «Esta playera no tiene tallas disponibles ahora.».
- Si la ficha no carga: mensaje y enlace «Elegir en la ficha». Con datos guardados (sin conexión), la tarjeta ofrece solo el enlace «Elegir talla y color», igual que la ficha, que no permite comprar sin datos actuales.
- Para no duplicar, extraje `lineaDeCarrito(playera, variante)` a `elegir-variante/modelo/eleccion.ts`; la ficha y la tarjeta la usan.
- Retroalimentación: región `aria-live="polite"` en cada tarjeta («Agregaste <diseño>, <color>, talla <talla> al carrito.») y el contador del encabezado se actualiza por el store, sin recargar.
- **Costo:** la primera pulsación hace una consulta de la ficha por diseño (una por tarjeta pulsada, con caché local mientras la tarjeta vive). Si el backend añadiera tallas al resumen, bastaría quitar esa consulta.

## Otras decisiones
- La búsqueda usa el parámetro que el catálogo ya leía: `texto`. Se recorta, se unen espacios, se limita a 100 caracteres y solo viaja como parámetro de dirección. Desde otra ruta lleva a `/catalogo?texto=…`; en `/catalogo` conserva los filtros activos y quita `pagina` y `aviso`. Una búsqueda vacía lleva a `/catalogo` sin término.
- FSD: el buscador es un widget nuevo (`widgets/buscador`) que `App.vue` inserta en la ranura `buscar` del encabezado; el agregado rápido vive en `paginas/catalogo/ui` porque compone entidades y funcionalidades.
- El formulario de filtros dejó de ser `role="search"` (ahora solo `aria-label="Filtros del catálogo"`) para no tener dos landmarks de búsqueda.
- Encabezado a 320 px: con sesión y lupa se compactó (logo más chico, menos relleno) para seguir en una sola fila.

## Pruebas
Nuevas (escritas primero y vistas en rojo; luego en verde): `src/paginas/catalogo/ui/catalogo-rediseno.test.ts` (filtros cerrados y chips, búsqueda como chip, sin resultados, nombre accesible, agregar con una variante, selector con varias variantes y Escape, fallo de la ficha) y `src/widgets/buscador/ui/BuscadorGlobal.test.ts` (role search, desde otra ruta, en `/catalogo` con filtros, búsqueda vacía, saneado). Además, 4 casos de axe en `tests/accesibilidad/rutas.test.ts`: filtros cerrados, abiertos con chips, selector de variante abierto y búsqueda activa (con y sin resultados, buscador del encabezado abierto).
Modificadas, sin debilitarlas:
- `PaginaCatalogo.test.ts`: el caso «aplicar filtros» ya no escribe en un campo «Buscar» (no existe en los filtros); ahora parte de `?texto=zzz` en la dirección y comprueba que «Aplicar» lo conserva.
- `src/aplicacion/enrutador/checkout.test.ts`: el selector de formularios excluye el `form[role=search]` del encabezado.
- `tests/accesibilidad/rutas.test.ts`: `revisar()` admite un paso de interacción previo a axe.

## Verificación
- `npm run lint`, `npm run type-check`, `npm test` (793 pasadas, 1 omitida en la ejecución completa antes de los últimos ajustes de estilo; tras ellos repetí catálogo y accesibilidad: 61 pasadas) y `npm run build` correctos. El resultado final de la rama se confirma al cierre de esta fase (ver el último mensaje de commit).
- Firefox con el mock: sin desborde horizontal a 320 px con sesión y con la lupa abierta; encabezado de una sola fila (61 px) tras compactarlo; foco vuelve al botón al cerrar con Escape; hoja del selector, panel de filtros y chips revisados a 375 px; 360, 768 y 1280 px del catálogo. Capturas en `docs/rediseno/capturas/` (`*-catalogo*.webp`).
- Sin interacción con sesiones reales: usé una cuenta ficticia del mock (`admin@ejemplo.test`) y su carrito local; no hay pago.

## NO verificado
- El agregado **real** contra el API y con sesión de verdad: solo probé contra el mock (el carrito de la sesión de ejemplo y el local en pruebas).
- La rejilla con muchos productos: el mock solo tiene uno, así que 2/3/4 columnas las comprobé por clases y por las columnas visibles, no con catálogo lleno.
- Safari/iOS y dispositivos reales (teclado en pantalla con la hoja inferior abierta, safe-area).
- El estado de arranque en frío con un API realmente lento: el mensaje depende de un temporizador de 4 s y lo cubre la lógica, pero no lo reproduje con un backend dormido.
- Lectores de pantalla reales (probé roles y regiones con axe, no con NVDA/VoiceOver).

## Riesgos
- Una consulta de ficha por cada tarjeta pulsada: con mucho tráfico, más lecturas al API de las que había.
- La hoja del selector es `position: fixed` y usa el alto de la barra inferior (4.75 rem); si cambia esa barra hay que ajustarla.
- Los chips de filtros muestran el valor tal como está en la dirección (por ejemplo, «aqua» en minúsculas).
- No se tocó el service worker; el CSS y JS nuevos entran por el precache habitual (≈ 520 KiB).

---

# Publicación (estado: detenida antes del primer PR)

## Punto de retorno anotado (6 dic 2026, antes de publicar)
- `main` en `9a74357` («Merge pull request #67 from MiguelDotDev/release»).
- Azure Container Apps `bhh-web` (grupo `bhh-prod-rg`, modo Single): revisión activa **`bhh-web--0000022`**, 100 % del tráfico, Healthy, imagen `ghcr.io/migueldotdev/blackhellheim-web:9a74357e039bc1cebc72b40307fa6d647962b500`.
- Reversa de despliegue (solo con OK de Miguel): `az containerapp revision activate -g bhh-prod-rg -n bhh-web --revision bhh-web--0000022` y `az containerapp ingress traffic set -g bhh-prod-rg -n bhh-web --revision-weight bhh-web--0000022=100`; o PR de reversa del merge a `main`.

## Por qué se detuvo
- `git fetch`/`git push` desde esta sesión fallan con `Permission denied (publickey)`: la clave SSH tiene passphrase y no hay agente cargado. No tengo esa credencial y no la busqué por otros medios.
- En GitHub (revisado solo lectura en el navegador) la rama `rediseno/gotico` termina en `e37b4cc` («capturas e informe»). **Faltan en el remoto los 4 commits más recientes**: pestañas de acceso (`dc6d489`), buscador global (`4dd3d17`), catálogo renovado (`2927c63`) y hoja del selector, encabezado a 320 px e informe de la fase 2 (`47bbc25`). Publicar ahora enviaría solo la fase 1.
- No pude traer `origin/developer` ni `origin/main` actuales para el merge: las referencias locales son las del último fetch (main `9a74357`, developer `23cc42a`, release `707f1af`).

## Comprobado localmente (rama en `47bbc25`)
Árbol limpio; lint, type-check, 793 pruebas (con axe) y build en verde; `docs/rediseno/capturas` pesa 340 KB (< 3 MB, se pueden incluir); sin archivos ni patrones de secretos en el diff contra `origin/main` (revisión por nombre y patrones, sin imprimir valores).
