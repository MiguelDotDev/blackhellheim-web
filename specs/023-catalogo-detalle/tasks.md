# Tareas: Catálogo y detalle de producto (HU-23)

**Pruebas**: primero (principio VI). **Etiquetas**: `[FE]` código de este repo · `[MANUAL]` solo la desarrolladora (no se inventan).
**Bloqueado por**: contratos de la API de catálogo (HU-19) y de precios (HU-20); interfaz del carrito (HU-24) y checkout (HU-27) para los botones. Esta HU tiene tareas `[MANUAL]`: no se marca «Hecha» hasta completarlas.


## Fase 1: Preparación

- [X] T001 [MANUAL] Copiar el `openapi.json` del backend que incluya el catálogo (HU-19) y los precios (HU-20) a `specs/023-catalogo-detalle/contratos/openapi.json` (el contrato lo define el repo `blackhellheim-api`; no se inventa aquí)
  - Hecho (2026-11-30, a petición de la desarrolladora): copiado el documento que publica `/openapi/v1.json` al compilar y ejecutar en local `origin/main` del backend (`c18cad2`); incluye catálogo, precios, variantes del admin y mockups.
  - Verificado (2026-12-01, a petición de la desarrolladora): se comparó con `/openapi/v1.json` de la API desplegada (revisión `cab407b` según la desarrolladora) y se sustituyó la copia. Cambios: altas de `VarianteCatalogoDto.varianteId`, `PlayeraDetalleDto.imagenesPorColor` e `ImagenCatalogoDto`; además solo cambian `servers[0].url` (ahora la de producción) y el salto de línea final.
- [X] T002 [FE] Apuntar `api:generar` al contrato vigente, regenerar y dejar en verde `tests/api/esquema-actualizado.test.ts`; documentar en `plan.md` los nombres reales de las operaciones
- [X] T003 [FE] Confirmar que están hechas las dependencias (HU-7, HU-9, HU-11); si no, detenerse y avisar
  - Las tres figuran «Hecha» en `docs/scrum/backlog.md`.

## Fase 2: Mock

- [X] T004 [FE] Escribir primero `tests/api/mock-catalogo.test.ts` (listado en `GET /catalogo/playeras`, filtros, detalle por slug en `GET /catalogo/playeras/{slug}`, 404) y ampliar `mock/respuestas.ts` con `satisfies` sobre los tipos generados (FR-007)
  - Datos copiados de producción (`mock/catalogo.ts`). El mock no emite ETag/304: el cliente no usa `If-None-Match`.

## Fase 3: Catálogo (US1)

- [X] T005 [FE] Escribir primero pruebas de la lista (paginación, filtros en la dirección, vacío, error con reintento, esqueletos de carga y que un fallo de red no borra lo ya mostrado) e implementar el estado del catálogo en un store reutilizable por HU-39 `paginas/catalogo` (FR-001, FR-002, FR-006)
- [X] T006 [FE] Prueba de que ningún archivo hace aritmética con precios y de que el precio mostrado es el recibido (formato `es-MX`) (FR-003)

## Fase 4: Detalle y variantes (US2)

- [X] T007 [FE] Escribir primero pruebas del selector de variante (disponibilidad, cambio de imagen y precio, teclado, estado no solo por color) e implementar `funcionalidades/elegir-variante` (FR-004, FR-005)
- [X] T008 [FE] Implementar la galería accesible y `paginas/detalle-producto` en la ruta `/catalogo/:slug` (detalle resuelto por slug) con 404 y marcador con texto alternativo si una imagen no carga (FR-005, FR-006)

## Fase 5: Compra (US3)

- [ ] T009 [FE] Escribir primero pruebas de Agregar al carrito y Comprar ahora (variante exacta, falta color/talla, deshabilitado sin existencia) e implementar contra la interfaz de HU-24/HU-27 (FR-003, FR-004)
  - Parcial (2026-12-01): botones deshabilitados con motivo (falta color/talla, sin existencia) y aviso «próximamente», con pruebas. Pendiente: pasar la variante al carrito y llevar al checkout cuando existan HU-24 y HU-27.
  - Parcial (2026-12-02, en `sprint/07`): «Agregar al carrito» pasa la variante exacta (cantidad 1) a HU-24; sin color, talla o existencia usa `aria-disabled` y al pulsarlo dice qué falta. Sigue pendiente «Comprar ahora» (HU-27).

## Fase 6: Prueba real

- [X] T010 [MANUAL] Probar catálogo y detalle contra la API real con imágenes de Printful
  - Incluye: listado, filtros, cambio de color y talla, slug inexistente, uso solo con teclado y vista en teléfono.
  - Ejecutada el 2026-12-01 por Claude Code con navegador automatizado (Firefox), a petición de la desarrolladora, contra la API de producción (revisión `cab407b` según la desarrolladora). Front en local (`npm run dev`) con un proxy temporal sin versionar, porque la API no admite el origen `http://localhost:5173`.
  - Verificado: listado con imagen y «Desde $439.00»; filtros de color, talla, precio y texto, sus combinaciones y el estado vacío; `orden` aceptado en sus cuatro valores; cambio de mockup entre Aqua y Ash; $439.00 / $479.00 por talla; 404 de slug inexistente; «Reintentar» en listado y detalle (fallo simulado con 503 en el proxy); Tab, Enter y flechas con foco visible; 390, 1280 (detalle) y 1440 px sin desborde horizontal; sin errores de la app en la consola capturada.
  - Fallo encontrado y corregido: al cambiar de color se seguía viendo la foto anterior mientras cargaba la nueva.
  - Sin verificar: el efecto de `orden` (hay una sola playera); variantes sin existencia (todas disponibles); galería con miniaturas y su teclado (una imagen por color); tecla Espacio (el navegador automatizado no activa con ella ni un control nativo de prueba); teléfono físico, otros navegadores y lector de pantalla; la web desplegada tras nginx.

## Fase final: Cierre

- [X] T011 [FE] `npm run lint`, `npm run type-check`, `npm run test` y `npm run build` en verde; README actualizado con lo nuevo
- [X] T012 [FE] Fila de HU-23 en `docs/scrum/backlog.md`: Estado = Por auditar/En progreso (hay tareas [MANUAL]); commit `HU-23: Catálogo y detalle de producto`; avisar «HU-23 terminada. Haz push a sprint/06»
  - 2026-12-01: Estado = En progreso. La HU no está terminada: faltan T009 (HU-24 y HU-27) y T010 [MANUAL].
