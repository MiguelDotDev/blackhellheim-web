# Plan de implementación: Lista de deseos (HU-36, parte web)

**Rama**: `sprint/10` · **Spec**: [spec.md](./spec.md) · **Bloqueado por**: HU-14, HU-23; contrato del API de lista de deseos (HU-36 api)

## Resumen

Slice `funcionalidades/lista-deseos` con botón de corazón y página de lista.

## Decisiones

- **D1 Optimista**: el store cambia primero y revierte si falla.
- **D2 Sin dependencias nuevas**.
- **D3 Contrato**: `contratos/openapi.yaml`, copia del backend (solo `/deseos`). Genera `compartido/api/generado/deseos.d.ts`, aparte del contrato general; operaciones `listarDeseos`, `agregarDeseo`, `quitarDeseo`.
- **D4 Estado**: store en memoria (`funcionalidades/lista-deseos`); se vacía al cerrar sesión. Sin la lista cargada, los corazones con sesión están deshabilitados.
- **D5 Corazón en el catálogo**: hermano de la tarjeta (la tarjeta es un enlace).

## Verificación de la constitución

I, II, III, V, VI, VII, VIII, IX, X y XI cumplen; ver decisiones.

## Licencias (principio VIII)

Sin dependencias nuevas.

## Estructura

```text
specs/036-lista-deseos/{spec.md, plan.md, tasks.md, contratos/openapi.yaml}
src/funcionalidades/lista-deseos/  src/paginas/lista-deseos/
mock/respuestas.ts (+ deseos)
```

## Riesgos

- **R-1**: Contrato inexistente hasta que el API lo publique.
- **R-2**: Es recorte: puede quedar sin implementar.
