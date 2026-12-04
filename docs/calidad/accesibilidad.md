# Accesibilidad y rendimiento (HU-41, medición parcial)

Fecha: 2026-12-04. Lighthouse 12.8.2 con `chrome-headless-shell` 158, perfil móvil por defecto, contra la imagen Docker local y la API simulada (`mock/`). Imágenes reales del Blob. Mediana de tres pasadas, en puntos de 100. Herramientas instaladas solo en una carpeta temporal.

«Antes»: commit `e60b7a4`. «Después»: con el gzip de nginx y los avisos de pedidos pendientes.

| Pantalla | Accesibilidad | Rendimiento | Buenas prácticas |
|---|---|---|---|
| Inicio | 100 → 100 | 91 → 97 | 96 → 96 |
| Catálogo | 100 → 100 | 81 → 90 | 96 → 96 |
| Ficha | 100 → 100 | 74 → 80 | 96 → 96 |
| Carrito vacío | 100 → 100 | 92 → 98 | 96 → 96 |
| Acceso | 100 → 100 | 91 → 98 | 96 → 96 |
| `/pago/resultado` sin sesión | 100 → 100 | 92 → 98 | 96 → 96 |
| Carrito con playera (sesión) | 100 → 100 | 96 → 96 | 100 → 100 |
| Checkout, domicilio (sesión) | 100 → 100 | 100 → 100 | 100 → 100 |
| `/pedidos` (sesión) | 100 → 100 | 100 → 100 | 100 → 100 |
| Detalle de pedido (sesión) | 100 → 100 | 100 → 100 | 100 → 100 |
| `/pago/resultado?pedido=` (sesión) | 100 → 100 | 100 → 100 | 100 → 100 |

Los pasos de envío y resumen del checkout se midieron solo en accesibilidad (modo instantánea): 100.

Las pantallas con sesión se midieron sin borrar el almacenamiento (service worker y cachés ya presentes): su rendimiento no es comparable con el de una primera visita.

## Resultado

- Ninguna falla de accesibilidad en las auditorías automáticas: no hubo nada que corregir.
- `tests/marca/contraste.test.ts` (12 pares) en verde.
- Buenas prácticas 96 sin sesión: `errors-in-console`. La respuesta con error observada sin sesión es el 401 de `/api/auth/renovar` (no se cambia: es la sesión).
- Ficha: LCP de 4.9 s en una pasada; la imagen principal pesa 514 KiB de 679 KiB. Pendiente: servir imágenes más pequeñas (no es cambio de este repo solamente).

## No medido

axe (T003), recorrido por teclado (T004), lector de pantalla, dispositivo real (T006 `[MANUAL]`) y producción.
