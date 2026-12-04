# Plan de implementación: Checkout con dirección mexicana y envío cotizado (HU-27)

**Rama**: `sprint/07` · **Spec**: [spec.md](./spec.md) · **Bloqueado por**: HU-14 (sesión), HU-23 y HU-24 (carrito); contrato del API de checkout y envío (historias 26 y 27 del API)

## Resumen

Página de checkout que encadena sesión, dirección, cotización y resumen, todo con datos del backend, y deja el pago para HU-29.

## Decisiones

- **D1 Estado del checkout**: store Pinia en memoria (sin persistir datos personales en almacenamiento).
- **D2 Re-cotización**: cualquier cambio invalida el total con un identificador de versión local.
- **D3 Validaciones**: funciones puras de formato (CP, teléfono) con pruebas; el servidor manda.
- **D4 Pedido al pasar al resumen**: `Idempotency-Key` (`crypto.randomUUID`) ligada a la firma de líneas, domicilio y método (desde HU-31, también el código de creadora si lo hay); misma firma, misma clave.
- **D5 Carrito vacío tras crear**: las líneas enviadas se guardan en memoria para reintentar o corregir sin restaurar el carrito.

## Contrato vigente (2026-12-03)

`contratos/openapi.json` es copia del `openapi.json` publicado por la API (la misma de `specs/024-carrito`). Operaciones: `cotizarEnvio` (`POST /envios/cotizar`), `crearPedido` (`POST /pedidos`, cabecera `Idempotency-Key`; 201 nuevo, 200 repetido, 409 clave con otro contenido). `iniciarPago` es de HU-29.

## Verificación de la constitución

I, II, III, V, VI, VII, VIII, IX, X y XI cumplen; ver decisiones.

## Licencias (principio VIII)

Sin dependencias nuevas.

## Estructura

```text
specs/027-checkout/{spec.md, plan.md, tasks.md, contratos/openapi.json}
src/funcionalidades/direccion-envio/  src/funcionalidades/cotizar-envio/  src/paginas/checkout/
mock/compra.ts (cotización y pedidos)
```

## Riesgos

- **R-1**: Contrato de checkout inexistente hasta que el API lo publique.
- **R-2**: Datos personales en memoria: no registrar la dirección en consola.
