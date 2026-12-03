# Plan de implementación: Pagar con Stripe (HU-29, parte web)

**Rama**: `sprint/08` · **Spec**: [spec.md](./spec.md) · **Bloqueado por**: HU-14, HU-24, HU-27; contrato del API de pago (HU-29 api); cuenta de Stripe

## Resumen

Slice `funcionalidades/pagar` con crear sesión, redirección y consulta del estado; páginas de resultado y cancelación.

## Decisiones

- **D1 Redirección completa**: `window.location.assign(urlDevuelta)` validando que sea `https:`; sin SDK de Stripe, sin dependencias nuevas.
- **D2 Consulta del estado**: reintentos con espera creciente (1, 2, 4, 8 s, máximo 5 intentos).
- **D3 Clave de idempotencia**: solo si el contrato la define.

## Contrato usado (T002)

`specs/029-pago-stripe/contratos/openapi.json`, descargado de `/openapi/v1.json` de la API en producción (el 2026-12-03; mismas rutas y componentes que la copia de HU-27). Operaciones: `iniciarPago` (`POST /pedidos/{id}/pago` → `SesionPagoDto {url, expiraUtc}`) y `obtenerPedido` (`GET /pedidos/{id}` → `PedidoDto`). No define clave de idempotencia para el pago (D3: no se envía), ni instrucciones de pago diferido, ni un estado «fallido»: US3.1 no puede mostrar instrucciones y un pago fallido se ve como pendiente.

La cancelación no muestra el carrito en la misma página (US2.3): el API lo vacía al crear el pedido; se ofrece pagar ese pedido y un enlace al carrito.

## Verificación de la constitución

I, II, III, V, VI, VII, VIII, IX, X y XI cumplen; ver decisiones.

## Licencias (principio VIII)

Sin dependencias nuevas.

## Estructura

```text
specs/029-pago-stripe/{spec.md, plan.md, tasks.md, contratos/openapi.json}
src/funcionalidades/pagar/  src/paginas/resultado-pago/
mock/respuestas.ts (+ pago)  tests/pago/*.test.ts
```

## Riesgos

- **R-1**: Contrato de pago inexistente hasta que el API lo publique.
- **R-2**: Redirección abierta si la API devolviera una dirección no `https:`: se valida el esquema.
