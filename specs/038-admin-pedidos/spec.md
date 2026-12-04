# Especificación de la funcionalidad: Panel de pedidos y ventas por código de creadora (HU-38, parte web)

**Rama de trabajo**: `sprint/09` · **Creada**: 2026-11-11 · **Estado**: Implementada parte web (2026-12-04); pendiente la prueba con una entrega real (HU-32)
**Historia**: HU-38 · **Sprint**: 9 · **Repos**: api + web · **Componente**: FE · **Depende de**: HU-14, HU-18, HU-31, HU-33
**Bloqueado por**: HU-32 (nada llega a `Enviado` en producción) para probar la entrega real. Contrato: [contratos/openapi.json](./contratos/openapi.json), copia de producción del 2026-12-04
**Entrada**: «Como administradora, quiero ver los pedidos y, por cada código de creadora, cuántas ventas tiene y la lista paginada de sus compras. Criterio: el panel muestra el total de ventas (pedidos entregados) por código y una lista paginada de las compras con ese código; los pedidos se filtran por estado y la administradora puede marcar uno como entregado.» (parte web de una historia api + web)

## Escenarios de usuario y pruebas *(obligatorio)*

### Historia de usuario 1 - Ver y filtrar pedidos (P1)

1. **Dado** el panel, **Cuando** abre `/admin/pedidos`, **Entonces** ve los pedidos del más reciente al más antiguo, paginados.
2. **Dado** un filtro por estado, código o «solo compras», **Entonces** quedan en la dirección y la lista y el total los respetan.
3. **Dado** un pedido, **Cuando** abre `/admin/pedidos/:id`, **Entonces** ve líneas, importes, fechas, código y domicilio.

### Historia de usuario 2 - Marcar como entregado (P1)

1. **Dado** un pedido `Enviado`, **Cuando** pulsa «Marcar como entregado», **Entonces** se le pide confirmación avisando que no se puede deshacer; al confirmar queda `Entregado`.
2. **Dado** cualquier otro estado, **Entonces** el botón no aparece.
3. **Dado** un `409`, **Entonces** ve el mensaje del API y se vuelve a pedir el pedido.
4. **Dado** un doble clic al confirmar, **Entonces** se envía una sola vez.

### Historia de usuario 3 - Ventas y compras por código (P1)

1. **Dado** `/admin/ventas`, **Entonces** ve pedidos entregados y total, y por cada código sus ventas y compras (conteo y total).
2. **Dado** un código, **Cuando** pulsa «Ver compras», **Entonces** abre `/admin/pedidos?codigo=X&soloCompras=true`.
3. **Dado** cero entregados, **Entonces** ve 0 y la explicación: solo cuentan los pedidos en estado `Entregado`, y solo se puede entregar uno `Enviado`.

## Requisitos *(obligatorio)*

- **FR-001**: Rutas `/admin/pedidos`, `/admin/pedidos/:id` y `/admin/ventas` con `meta.rol = Administrador`; enlaces en el menú solo para administradora. El servidor es la autoridad.
- **FR-002**: Filtros `estado`, `codigo` y `soloCompras` (se pueden combinar) y página, en la dirección. Compras = `Pagado`, `EnProduccion`, `Enviado`, `Entregado`.
- **FR-003**: Entregar usa `POST /admin/pedidos/{id}/entregar`, solo se ofrece en `Enviado`, con confirmación obligatoria y un solo envío.
- **FR-004**: Conteos y totales se muestran como los devuelve `GET /admin/ventas`; la web no suma.
- **FR-005**: El domicilio solo se pide en el detalle (o llega al entregar); no va a almacenamiento, store ni consola. Las peticiones de administración usan `cache: 'no-store'`.
- **FR-006**: Accesibilidad: tablas con `caption` y encabezados `col`/`row`, nombres distintos por fila, foco al cambiar de página o filtro, `role="status"`/`alert`.
- **FR-007**: Estados de carga, vacío y error (401, 403, 404, 409, 429, 5xx y red). El mock los cubre todos.

## Criterios de éxito

- **SC-001**: Entregar toma menos de 3 interacciones desde el detalle.
- **SC-002**: En el mock, las compras de cada código coinciden con el total del listado filtrado.
- **SC-003**: 0 sumas de dinero en el cliente.

## Supuestos y límites

- En producción ningún pedido llega a `Enviado` hasta HU-32 y la confirmación real de Printful: las ventas salen en cero. La entrega solo se prueba con mock y pruebas.
- El contrato no declara `429` en las rutas de administración; la web lo trata igualmente.
- El listado identifica al cliente solo por `clienteId`; la tabla no lo muestra (está en el detalle).
- **Despliegue**: la API va primero.
