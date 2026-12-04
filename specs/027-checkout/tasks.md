# Tareas: Checkout con dirección mexicana y envío cotizado (HU-27)

**Pruebas**: primero (principio VI). **Etiquetas**: `[FE]` código de este repo · `[MANUAL]` solo la desarrolladora (no se inventan).
**Bloqueado por**: HU-14 (sesión), HU-23 y HU-24 (carrito); contrato del API de checkout y envío (historias 26 y 27 del API). Esta HU tiene tareas `[MANUAL]`: no se marca «Hecha» hasta completarlas.


## Fase 1: Preparación

- [X] T001 [MANUAL] Copiar el `openapi.json` del backend que incluya la cotización de envío y el resumen de checkout a `specs/027-checkout/contratos/openapi.json` (el contrato lo define el repo `blackhellheim-api`; no se inventa aquí)
  - Hecho (2026-12-03, a petición de la desarrolladora): copia del publicado ya presente en `specs/024-carrito/contratos`.
- [X] T002 [FE] Apuntar `api:generar` al contrato vigente, regenerar y dejar en verde `tests/api/esquema-actualizado.test.ts`; documentar en `plan.md` los nombres reales de las operaciones
- [X] T003 [FE] Confirmar que están hechas las dependencias (HU-14, HU-23, HU-24); si no, detenerse y avisar

## Fase 2: Mock y validaciones

- [X] T004 [FE] Escribir primero `tests/api/mock-checkout.test.ts` y ampliar el mock con cotización (`STANDARD` y `STANDARD_CARBON_OFFSET`) y pedidos con idempotencia y 409 (FR-004)
- [X] T005 [FE] Escribir primero pruebas de validación (CP de 5 dígitos, teléfono de 10, obligatorios) e implementar las funciones puras (FR-003)

## Fase 3: Sesión y retorno (US1)

- [X] T006 [FE] Escribir primero pruebas de guardia del checkout (visitante → acceso con destino, carrito vacío → catálogo, retorno con el carrito intacto, variante sin existencia → aviso y vuelta al carrito, renovación de sesión que conserva lo capturado) e implementar la ruta con `meta.requiereSesion` (FR-001)

## Fase 4: Dirección, envío y resumen (US2, US3)

- [X] T007 [FE] Escribir primero pruebas del formulario de dirección (errores por campo, del servidor, accesibilidad, sin colonia ni municipio) e implementar `funcionalidades/direccion-envio` (FR-003, FR-006)
- [X] T008 [FE] Escribir primero pruebas de cotización (opciones, error con reintento, recotizar al cambiar, total descartado, Pagar deshabilitado sin total válido) e implementar `funcionalidades/cotizar-envio` y el resumen; prueba de que no hay aritmética de dinero (FR-002, FR-004, FR-005)
- [X] T013 [FE] Escribir primero pruebas de «Comprar ahora» y activarlo en el detalle (FR-008)
- [X] T009 [FE] Dejar el botón Pagar con el gancho `onPagar` deshabilitado hasta HU-29 (FR-007)

## Fase 5: Integración

- [ ] T010 [MANUAL] Probar contra la API real, con una dirección de prueba, la cotización y la creación del pedido (incluida la repetición con la misma clave)

## Pulido tras la verificación manual (2026-12-04)

- [x] T014 [FE] Escribir primero la prueba de «Comprar ahora» → checkout y llevar el foco al `h1` al montar la página (antes quedaba en `body`)
- [x] T015 [FE] Escribir primero pruebas de respuesta perdida seguida de un 4xx (incluido el 409 y sin poder releer el carrito) y conservar las líneas y el motivo, en vez de «Tu carrito está vacío»

## Fase final: Cierre

- [X] T011 [FE] `npm run lint`, `npm run type-check`, `npm run test` y `npm run build` en verde; README actualizado con lo nuevo
- [X] T012 [FE] Fila de HU-27 en `docs/scrum/backlog.md`: Estado = Por auditar/En progreso (hay tareas [MANUAL]); commit `HU-27: Checkout con dirección mexicana y envío cotizado`; avisar «HU-27 terminada. Haz push a sprint/07»
