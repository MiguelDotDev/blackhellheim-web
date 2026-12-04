# Tareas: PWA instalable y consulta sin conexión (HU-39)

**Pruebas**: primero (principio VI). **Etiquetas**: `[FE]` código de este repo · `[MANUAL]` solo la desarrolladora (no se inventan).
**Bloqueado por**: HU-35 para avisos y push. Con esa parte o tareas `[MANUAL]` pendientes, la HU no se marca «Hecha».
**Orden**: estricto por etapas; cada etapa termina con `lint`, `type-check`, `test` y `build` en verde y se publica antes de empezar la siguiente.

## Fase 0: Aprobación

- [x] T001 [MANUAL] Aprobar spec, plan y tareas, incluidos: seguir con HU-23/24/33/34 «En progreso», un commit por etapa, D5, D8, D10, D12 y la caducidad de 30 días (aprobado el 2026-12-04, decisiones 1 a 10)

## Etapa 1: Manifiesto y aviso

- [x] T002 [FE] Pruebas y `public/manifest.webmanifest` más su enlace en `index.html`; comprobar medidas de los tres iconos (FR-001)
- [x] T003 [FE] Prueba en `tests/despliegue/nginx.test.ts`, `default_type` en nginx y comprobación de `Content-Type` en `despliegue.yml` (con su prueba); verificar con la imagen en Docker local (FR-002)
- [x] T004 [FE] `widgets/aviso-conexion` con pruebas, en `App.vue` (FR-003)
- [x] T005 [FE] Controles en verde y README; commit `HU-39: etapa 1, manifiesto y aviso sin conexión`; avisar
- [ ] T006 [MANUAL] Publicar; confirmar la cabecera en producción; instalar en Android y revisar nombre, icono, colores y aviso en modo avión con la app abierta

## Etapa 2: Service worker y catálogo

**2a** (publicada aparte): T007-T009, T012, T013. **2b**: T010, T011 y las imágenes (FR-006, FR-007), T014-T016.

- [x] T007 [FE] Instalar `vite-plugin-pwa@2.0.0` y `workbox-window@7` (y `workbox-build@7`); confirmar licencias y árbol frente a `plan.md`
- [x] T008 [FE] Prueba sobre la configuración y el `sw.js` generado: precaché solo de `dist`, sin regla para `/api/`, denylist, límites de imágenes; configurar el plugin (FR-004, FR-005; FR-006 pasa a 2b)
- [x] T009 [FE] Registro del worker (antes de la renovación de sesión) y `widgets/aviso-version`, con pruebas; el carrito se conserva (FR-008)
- [ ] T010 [FE] `compartido/lib/almacen-local.ts` y catálogo visto en `entidades/producto`, con pruebas de límites y de almacenamiento caído o lleno (FR-007)
- [ ] T011 [FE] Catálogo y ficha usan la copia ante fallo sin respuesta o 5xx, con fecha, «Agregar» deshabilitado y mensaje para lo no guardado; reconsultar al volver la red, con pruebas (escenarios 2.2-2.4)
- [x] T012 [FE] En Docker local con el mock: abrir sin red, comprobar que Cache Storage no contiene `/api/` y actualizar de una versión a otra (escenarios 2.1, 2.5, 2.6)
- [x] T013 [FE] Ensayar la reversión en local: instalar el worker, compilar con `selfDestroying: true`, comprobar desregistro, cachés vacías y carrito intacto; documentarlo en README y `docs/despliegue-azure.md` (FR-009)
- [ ] T014 [FE] Controles en verde; commit `HU-39: etapa 2, service worker y catálogo sin conexión`; avisar
- [ ] T015 [MANUAL] Publicar; en Android, modo avión: abrir, catálogo e imágenes vistas, pantalla no guardada; revisar el almacenamiento por depuración remota; comprobar acceso y pago de prueba con el worker activo
- [ ] T016 [MANUAL] En la siguiente publicación, confirmar que aparece el aviso de versión nueva y que actualiza

## Etapa 3: Pedidos sin conexión y arranque

- [ ] T017 [FE] Sesión: resultado de la renovación inicial y contador de generación, con pruebas de renovación tardía tras acceder o cerrar (FR-013, D11)
- [ ] T018 [FE] Arranque sin bloqueo y guardia con tope de 3 s; auditar pantallas que asumían la sesión resuelta; pruebas de red lenta, nula, 401, 5xx y retorno de pago (FR-013, SC-004)
- [ ] T019 [FE] `entidades/pedido/api/local.ts`: pruebas de campos permitidos (sin domicilio ni token), límites, caducidad, propiedad y carreras (FR-010, FR-011, FR-015)
- [ ] T020 [FE] `proveedores/sin-conexion.ts`: borrado en cierre, 401, cambio de usuaria y entre pestañas; cierre pendiente sin red; pruebas (FR-012, D12)
- [ ] T021 [FE] Estado «última usuaria conocida»: guardia, `/pedidos` y `/pedidos/:id` en lectura local, sin pagar, botón de borrado, reconsulta al volver la red; pruebas con accesibilidad (FR-014)
- [ ] T022 [FE] Prueba de arquitectura: administración no importa el almacén (FR-016)
- [ ] T023 [FE] README (modo avión) y controles en verde; fila de HU-39 = En progreso; commit `HU-39: etapa 3, pedidos sin conexión`; avisar «Haz push a sprint/11» (FR-017)
- [ ] T024 [MANUAL] Publicar; en Android: ver pedidos y abrir en modo avión; red lenta; cerrar sesión sin red y reconectar; entrar con otra cuenta; confirmar por depuración remota que no hay token ni domicilio

## Pendiente por HU-35 (no se implementa aquí)

- [ ] T025 [FE] Bandeja de avisos sin conexión sobre el almacén de la etapa 3 (HU-35 T010); `push` y `notificationclick` en el worker (HU-35)
- [ ] T026 [MANUAL] Prueba en modo avión con avisos; solo entonces valorar HU-39 «Hecha»

## Estimación de publicaciones

| Etapa | Tareas | Vueltas `sprint/11` → `main` |
|---|---|---|
| 1 | T002-T006 | 1 |
| 2 | T007-T016 | 1, más 1 de corrección probable (T016 puede aprovechar la de la etapa 3) |
| 3 | T017-T024 | 1, más 1 de corrección probable |
| Total | | 3 como mínimo, 5 probable, sin contar HU-35 |
