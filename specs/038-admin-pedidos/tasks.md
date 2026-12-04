# Tareas: Panel de pedidos y ventas por código de creadora (HU-38, parte web)

**Pruebas**: primero (principio VI). **Etiquetas**: `[FE]` código de este repo · `[MANUAL]` solo la desarrolladora (no se inventan).
**Bloqueado por**: HU-32 para la entrega real. Esta HU tiene tareas `[MANUAL]`: no se marca «Hecha» hasta completarlas.


## Fase 1: Preparación

- [x] T001 [MANUAL] Copiar el contrato (hecho por encargo expreso, desde producción; ver plan D8)
- [x] T002 [FE] `api:generar` al contrato de HU-38, regenerar y documentar las operaciones
- [x] T003 [FE] Revisar dependencias (siguen «En progreso»; ver plan D7)

## Fase 2: Mock

- [x] T004 [FE] `tests/api/mock-admin-pedidos.test.ts` y `mock/admin-pedidos.ts` (401, 403, 404, 409, 429, 500, 503, red) (FR-007)

## Fase 3: Pedidos (US1)

- [x] T005 [FE] Lista y detalle en `paginas/admin-pedidos`, rutas y menú (FR-001, FR-002, FR-005, FR-006)

## Fase 4: Entrega (US2)

- [x] T006 [FE] `funcionalidades/entregar-pedido`: confirmación, un solo envío, 409 y refresco (FR-003)

## Fase 5: Ventas (US3)

- [x] T007 [FE] `paginas/admin-ventas`: totales del backend, cero ventas, compras por código (FR-004)

## Fase 6: Integración

- [ ] T008 [MANUAL] Probar entrega y ventas por código contra la API real (bloqueada por HU-32)

## Fase final: Cierre

- [x] T009 [FE] `lint`, `type-check`, `test` y `build` en verde; README actualizado
- [x] T010 [FE] Fila de HU-38 en el backlog: En progreso (T008 pendiente)
