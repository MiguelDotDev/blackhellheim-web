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
