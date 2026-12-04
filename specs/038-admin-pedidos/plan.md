# Plan de implementación: Panel de pedidos y ventas por código de creadora (HU-38, parte web)

**Rama**: `sprint/09` · **Spec**: [spec.md](./spec.md) · **Bloqueado por**: HU-32 solo para la entrega real

## Resumen

Lista, detalle y ventas de administración, con la acción de entrega.

## Contrato

`contratos/openapi.json` es la copia de `/openapi/v1.json` de producción (2026-12-04). `api:generar` apunta aquí. Operaciones: `listarPedidosAdmin`, `obtenerPedidoAdmin`, `entregarPedido`, `obtenerVentas`. Además cambia el 429 de `validarCodigoCreadora` a `ProblemDetailsReintento`.

## Decisiones (2026-12-04)

- **D1 Confirmación**: `<dialog>` nativo, sin dependencias; «Cancelar» va primero y recibe el foco. jsdom no implementa `showModal`: las pruebas lo simulan y el comportamiento nativo se revisa en navegador.
- **D2 Refresco**: tras 409, 404, 5xx o corte al entregar se vuelve a pedir el pedido; ante 5xx o red se dice que no se sabe si se aplicó.
- **D3 Ventas**: página propia `/admin/ventas` en lugar de `/admin/creadoras/:codigo`; las compras de un código son la lista de pedidos filtrada.
- **D4 Datos personales**: el pedido con domicilio vive en un `shallowRef` del componente; se borra al cambiar de pedido, salir o perder la sesión. `cache: 'no-store'` en las cuatro peticiones. La web no tiene hoy service worker que pudiera guardarlas.
- **D5 Sin conexión**: el principio IV pide ver pedidos sin conexión; se entiende de la clienta. Las vistas de administración no se guardan, para no persistir datos personales ajenos.
- **D6 Filtros**: se aplican con el botón «Filtrar» y viven en la dirección; al cambiar la consulta se vacía la lista y el foco va a «Resultados».
- **D7 Dependencias**: se implementa aunque HU-14/18/31/33 sigan «En progreso» (petición expresa); su código ya está integrado.
- **D8 T001**: la copia del contrato, marcada `[MANUAL]`, la hizo el agente por encargo expreso.

## Verificación de la constitución

I, II, III, V, VI, VII, VIII, IX, X y XI cumplen; IV, ver D5.

## Licencias (principio VIII)

Sin dependencias nuevas.

## Estructura

```text
src/entidades/pedido/api/admin.ts
src/funcionalidades/entregar-pedido/  src/paginas/admin-pedidos/  src/paginas/admin-ventas/
mock/admin-pedidos.ts (x-mock-fallo: 404|409|429|500|503|red)
```

## Riesgos

- **R-1**: La entrega nunca se ha ejercido contra la API real (HU-32).
- **R-2**: Datos personales visibles en pantalla de la administradora.
