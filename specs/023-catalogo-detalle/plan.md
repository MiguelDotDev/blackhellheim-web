# Plan de implementación: Catálogo y detalle de producto (HU-23)

**Rama**: `sprint/06` · **Spec**: [spec.md](./spec.md) · **Bloqueado por**: contratos de la API de catálogo (HU-19) y de precios (HU-20); interfaz del carrito (HU-24) y checkout (HU-27) para los botones

## Resumen

Páginas públicas de catálogo y detalle con selector de variante, que consumen el cliente generado y delegan carrito y checkout a HU-24 y HU-27.

## Decisiones

- **D1 Variante como estado local**: la variante elegida vive en el componente y se pasa por identificadores al carrito; no se persiste.
- **D2 Precios**: se formatean con `Intl.NumberFormat('es-MX')` sobre el número recibido; sin sumas ni descuentos. Si el contrato entrega el precio en unidades menores o ya formateado, se muestra tal cual lo define el contrato (se confirma en T002); el formato es solo presentación y nunca recalcula ni redondea el importe.
- **D3 Filtros en la dirección**: `vue-router` con `query`, sin dependencias nuevas.
- **D4 Detalle por slug**: la ruta del front es `/catalogo/:slug` y el detalle se pide con `GET /catalogo/playeras/{slug}`; cada elemento del listado enlaza con su `slug`. No se usa id.
- **D5 Operaciones del contrato** (T002): `listarPlayeras` (`GET /catalogo/playeras`; query `pagina`, `tamano`, `texto`, `color`, `talla`, `precioMin`, `precioMax`, `orden`) y `obtenerPlayera` (`GET /catalogo/playeras/{slug}`). El precio llega como número en MXN (`precioDesdeMxn`, `precioMxn`) o `null` si no hay tipo de cambio. Observado en producción (2026-12-01), no descrito en el contrato: `orden` admite `novedad`, `precio_asc`, `precio_desc`, `nombre`; `pagina` ≥ 1; `tamano` 1–50; `color`, `talla` y `texto` no distinguen mayúsculas; color, talla y precio se evalúan sobre una misma variante.

## Verificación de la constitución

I, II, III, V, VI, VII, VIII, IX, X y XI cumplen; ver decisiones.

## Licencias (principio VIII)

Sin dependencias nuevas.

## Estructura

```text
specs/023-catalogo-detalle/{spec.md, plan.md, tasks.md, contratos/openapi.json}
src/entidades/producto/  src/funcionalidades/elegir-variante/
src/paginas/catalogo/  src/paginas/detalle-producto/  mock/respuestas.ts (+ catálogo)
```

## Riesgos

- **R-1** (cerrado 2026-12-01): contrato confirmado contra producción (T001).
- **R-2**: Imágenes pesadas: tamaños y `loading=lazy`; medir con HU-41.
- **R-3** (cerrado 2026-12-01): `VarianteCatalogoDto` trae `varianteId` (uuid).
- **R-4** (cerrado 2026-12-01): `PlayeraDetalleDto.imagenesPorColor` asocia cada imagen a un color; si el color no tiene, se usan `imagenes`.
- **R-5**: El listado no trae portada con mockup; la tarjeta usa `imagenUrl`.
