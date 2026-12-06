# Tareas: Confirmación y estado del pedido (HU-33)

**Pruebas**: primero (principio VI). **Etiquetas**: `[FE]` código de este repo · `[MANUAL]` solo la desarrolladora (no se inventan).
**Bloqueado por**: HU-14, HU-29; contrato del API de pedidos (HU-33/34 api). Esta HU tiene tareas `[MANUAL]`: no se marca «Hecha» hasta completarlas.


## Fase 1: Preparación

- [x] T001 [MANUAL] Copiar el `openapi.json` del backend que incluya la consulta de pedido (HU-33/34 api) a `specs/033-confirmacion-pedido/contratos/openapi.json` (el contrato lo define el repo `blackhellheim-api`; no se inventa aquí)
- [x] T002 [FE] Apuntar `api:generar` al contrato vigente, regenerar y dejar en verde `tests/api/esquema-actualizado.test.ts`; documentar en `plan.md` los nombres reales de las operaciones
- [x] T003 [FE] (revisado el 2026-12-05: HU-14 está «Hecha»; HU-29 tiene el código integrado y solo le faltan sus tareas [MANUAL] T008 y T009 de Stripe, así que no bloquea esta HU) Confirmar que están hechas las dependencias (HU-14, HU-29); si no, detenerse y avisar

## Fase 2: Mock

- [x] T004 [FE] Escribir primero `tests/api/mock-pedidos.test.ts` y ampliar el mock con un pedido por estado y el 404 (FR-007)

## Fase 3: Entidad y página

- [ ] T005 [FE] (etiquetas y entidad hechas; el store reutilizable queda para HU-39 T019/T021, que añade el almacén local; no se hace aquí para no duplicarlo) Escribir primero la prueba de etiquetas (todo estado del enum tiene texto; desconocido → genérico) e implementar `entidades/pedido`, con el estado del pedido en un store reutilizable por HU-34 y HU-39 (FR-003, FR-006)
- [x] T006 [FE] (guía y rastreo hechos en T011-T013 con datos simulados; sin «guía pendiente» por decisión del 2026-12-06) Escribir primero pruebas de la página (datos, guía pendiente, 404, enlace `https:` con `rel`, estado no solo por color, sin sesión → acceso) e implementar `paginas/pedido` (FR-001, FR-002, FR-004, FR-005, FR-006)

## Fase 4: Integración

- [x] T011 [FE] Copiar `openapi.yaml` de `blackhellheim-api/specs/028-pedidos/contratos` (cf90d5d) a `contratos/openapi.yaml`; generar `pedidos.d.ts` en `api:generar` y cubrirlo en `esquema-actualizado.test.ts`
- [x] T012 [FE] Pruebas primero (rojas y luego verdes) del bloque «Seguimiento del envío»: 0, 1 y 2 paquetes, url null, transportista null, url no https, campos ausentes; ampliar el mock con `envios`
- [x] T013 [FE] Sección «Seguimiento del envío» en `PaginaPedido.vue` (sin texto de «guía pendiente»); «Enviado» verificado en detalle y listado; aviso de HU-35 lleva a `pedido`
- [ ] T007 [MANUAL] Probar con un pedido real pagado y uno con guía de Printful

- [ ] T010 [MANUAL] (código hecho en T011-T013 con datos simulados; falta comprobar con el API publicado) Cuando HU-32 publique en el API el número y el enlace de guía en `PedidoDto`: copiar el nuevo `openapi.json`, regenerar y retomar T006 (guía, «guía pendiente» y enlace `https:` con `rel="noopener noreferrer"`; US2.1, US2.3, FR-004)

## Fase final: Cierre

- [x] T008 [FE] `npm run lint`, `npm run type-check`, `npm run test` y `npm run build` en verde; README actualizado con lo nuevo
- [x] T009 [FE] Fila de HU-33 en `docs/scrum/backlog.md`: Estado = Por auditar/En progreso (hay tareas [MANUAL]); commit `HU-33: Confirmación y estado del pedido`; avisar «HU-33 terminada. Haz push a sprint/09»
