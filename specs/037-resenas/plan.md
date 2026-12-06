# Plan de implementación: Reseñas con estrellas y comentarios (HU-37, parte web)

**Rama**: `sprint/10` · **Spec**: [spec.md](./spec.md) · **Contrato**: `contratos/openapi.yaml` (copia del backend)

## Resumen

Bloque de reseñas en la ficha (`funcionalidades/resenas`) y moderación en `paginas/admin-resenas` (`/admin/resenas`).

## Decisiones

- **D1 Sin `v-html`**: autora y comentario solo por interpolación; lo fija una prueba.
- **D2 Elegibilidad**: el contrato no tiene consulta de «¿puedo reseñar?». El formulario se ofrece con sesión y, ante 403 `compra_requerida`, se sustituye por la explicación.
- **D3 Contrato**: genera `compartido/api/generado/resenas.d.ts`; operaciones `listarResenas`, `obtenerMiResena`, `guardarMiResena`, `borrarMiResena`, `listarResenasAdmin`, `ocultarResena`, `mostrarResena`.
- **D4 Sin caché**: consultas con `cache: 'no-store'`, nada en IndexedDB y el service worker no se toca. Sin red se deshabilitan formulario y botones.
- **D5 Estado local** del componente; no hace falta un store.

## Verificación de la constitución

I, II, III, V, VI, VII, VIII, IX, X y XI cumplen; ver decisiones.

## Licencias (principio VIII)

Sin dependencias nuevas.

## Estructura

```text
specs/037-resenas/{spec.md, plan.md, tasks.md, contratos/openapi.yaml}
src/funcionalidades/resenas/  src/paginas/admin-resenas/
mock/resenas.ts
```
