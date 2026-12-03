# Tareas: Carrito que se conserva (HU-24, parte web)

**Pruebas**: primero (principio VI). **Etiquetas**: `[FE]` código de este repo · `[MANUAL]` solo la desarrolladora (no se inventan).
**Bloqueado por**: HU-14 (sesión y gancho de sesión iniciada); contrato del API de carrito (HU-24 api). Esta HU tiene tareas `[MANUAL]`: no se marca «Hecha» hasta completarlas.


## Fase 1: Preparación

- [X] T001 [MANUAL] Copiar el `openapi.json` del backend que incluya el carrito y su fusión (HU-24 api) a `specs/024-carrito/contratos/openapi.json` (el contrato lo define el repo `blackhellheim-api`; no se inventa aquí)
  - Hecho (2026-12-02, a petición de la desarrolladora): descargado de `/openapi/v1.json` de producción, sin token.
- [X] T002 [FE] Apuntar `api:generar` al contrato vigente, regenerar y dejar en verde `tests/api/esquema-actualizado.test.ts`; documentar en `plan.md` los nombres reales de las operaciones
- [X] T003 [FE] Confirmar que están hechas las dependencias (HU-7, HU-9, HU-14, HU-23); si no, detenerse y avisar
  - HU-7, HU-9 y HU-14 «Hecha». HU-23 «En progreso»: su T009 depende de esta HU; la desarrolladora pidió implementarlas juntas.

## Fase 2: Mock y almacenamiento local

- [X] T004 [FE] Escribir primero `tests/api/mock-carrito.test.ts` y ampliar el mock con carrito y fusión (FR-007)
  - Incluye también envío, pedidos y pago, CORS para `DELETE` e `Idempotency-Key`, y el arreglo del 204 y de `codigo`/`detail` en `resolver`.
- [X] T005 [FE] Escribir primero las pruebas del repositorio local (persistencia, cantidades, límites, memoria si no hay almacenamiento, sin precios guardados) e implementarlo con IndexedDB; si hace falta `fake-indexeddb`, verificar y anotar su licencia (FR-001)
  - `fake-indexeddb` 6.2.8, solo desarrollo: licencia Apache-2.0 (no MIT, como suponía el plan), sin dependencias.

## Fase 3: Fusión y carrito con sesión

- [X] T006 [FE] Escribir primero pruebas de fusión (éxito, variante repetida decidida por el servidor, fallo conserva el local) y del repositorio remoto; implementar `entidades/carrito` con la interfaz agregar/cambiar cantidad/quitar/vaciar/contar usada por HU-23 y HU-27 (FR-004) y conectar el gancho de sesión iniciada de HU-14 (FR-002, FR-003)
  - El gancho se complementa con un intento al arrancar si la sesión se renovó (reintento de una fusión fallida). Las omitidas y lo pendiente se muestran en `/carrito` (T008).
- [X] T007 [FE] Prueba de cierre de sesión (vuelve a carrito local vacío) y sincronización entre pestañas (FR-006)

## Fase 4: Interfaz

- [X] T008 [FE] Escribir primero pruebas del contador accesible y de la página `/carrito` (línea no disponible marcada, cantidades, precios del resumen sin sesión tomados del store del catálogo de HU-23 y nunca guardados en el carrito) e implementar `widgets/icono-carrito` y `paginas/carrito` (FR-004, FR-005)
  - Sin sesión los datos y el precio unitario se piden al detalle del catálogo por slug (no hay un store de detalle en HU-23) y no se guardan; no se muestra subtotal ni total.

## Fase 5: Integración

- [ ] T009 [MANUAL] Probar la fusión contra la API real (carrito local + cuenta con carrito previo)

## Fase final: Cierre

- [X] T010 [FE] `npm run lint`, `npm run type-check`, `npm run test` y `npm run build` en verde; README actualizado con lo nuevo
- [X] T011 [FE] Fila de HU-24 en `docs/scrum/backlog.md`: Estado = Por auditar/En progreso (hay tareas [MANUAL]); commit `HU-24: Carrito que se conserva`; avisar «HU-24 terminada. Haz push a sprint/07»
  - 2026-12-02: Estado = En progreso. Falta T009 [MANUAL] (fusión contra la API real).
