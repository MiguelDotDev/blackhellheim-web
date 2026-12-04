# Especificación de la funcionalidad: Código de creadora en el checkout y su administración (HU-31, parte web)

**Rama de trabajo**: `sprint/09` · **Creada**: 2026-11-11 · **Estado**: Borrador
**Historia**: HU-31 · **Sprint**: 9 · **Repos**: api + web · **Componente**: FE · **Depende de**: HU-14, HU-18, HU-27
**Bloqueado por**: HU-14, HU-18 (patrón de panel), HU-27; contrato del API de códigos (HU-31 api)
**Entrada**: «Como administradora, quiero crear códigos de creadora y que la cliente los escriba en el checkout, para saber cuántas ventas trae cada una. Criterio: el código se valida al aplicarlo y el pedido lo guarda; no cambia el precio ni genera comisión.» (parte web de una historia api + web)

## Escenarios de usuario y pruebas *(obligatorio)*

### Historia de usuario 1 - La cliente escribe un código en el checkout (Prioridad: P1)

1. **Dado** el checkout, **Cuando** escribe un código y lo aplica, **Entonces** la web lo valida con el backend y muestra «código aplicado» o el motivo del rechazo.
2. **Dado** un código aplicado, **Cuando** continúa, **Entonces** el código viaja con el pedido y el total mostrado no cambia por él.
3. **Dado** un código inválido o vacío, **Cuando** lo aplica, **Entonces** el checkout sigue funcionando sin código.

### Historia de usuario 2 - La administradora crea y consulta códigos (Prioridad: P1)

1. **Dado** el panel de administración, **Cuando** crea un código para una creadora, **Entonces** se guarda y aparece en la lista.
2. **Dado** un código duplicado o con formato inválido, **Cuando** guarda, **Entonces** ve el error del servidor junto al campo.
3. **Dado** un código existente, **Cuando** lo desactiva o lo edita (si el contrato lo permite), **Entonces** el cambio se refleja.

### Casos límite

- El código no altera precios, totales ni comisiones (principio III): el cliente no calcula nada con él.
- Mayúsculas/minúsculas y espacios: se normaliza según indique el contrato.
- Código aplicado y luego quitado: se envía el pedido sin código.
- Usuario sin rol Administrador en el panel: «sin permiso» (HU-14).
- Reintentos de validación: limitar clics (botón deshabilitado en curso).

## Requisitos *(obligatorio)*

- **FR-001**: MUST validar el código con la operación del contrato del API (HU-31 api) al aplicarlo.
- **FR-002**: MUST enviar el código aceptado junto al pedido; MUST NOT enviar ni calcular descuentos o comisiones.
- **FR-003**: El resumen del checkout MUST seguir mostrando los totales del backend sin cambios por el código.
- **FR-004**: Panel `/admin/creadoras` con rol Administrador: crear, listar y (si el contrato lo trae) editar/desactivar.
- **FR-005**: Formularios accesibles con errores por campo.
- **FR-006**: Mock ampliado con validar, crear y listar códigos.
- **FR-007**: Slices `funcionalidades/codigo-creadora` y `paginas/admin-creadoras`.

## Criterios de éxito

- **SC-001**: La cliente aplica un código en menos de 10 segundos.
- **SC-002**: 0 cambios de total atribuibles al código en las pruebas.
- **SC-003**: Crear un código en menos de 1 minuto.

## Supuestos

- El API define formato, unicidad y validación del código; la web remite al contrato.
- Las estadísticas de ventas por código son de HU-38.
- El panel reutiliza el patrón de formulario y la guardia por rol de HU-14/HU-18.

## Cambios que exige la API ya desplegada (anotado el 2026-12-04; implementado el 2026-12-04)

Fuente: `blackhellheim-api`, `specs/031-codigo-creadora` y contrato 028. En producción desde el merge `8a0a463` de la API.

### Contrato
- Copiar el `openapi.json` publicado (T001) y regenerar tipos.
- `validarCodigoCreadora`: `POST /codigos-creadora/validar`, con sesión, `{codigo}` → `200 {codigo}` normalizado.
- `crearCodigoCreadora` y `listarCodigosCreadora`: `POST`/`GET /admin/codigos-creadora` (`{codigo, nombreCreadora}`; lista con `pagina`, `tamano`, `total`).
- `crearPedido` acepta `codigoCreadora` opcional; `PedidoDto` trae `codigoCreadora` (`string` o `null`, siempre presente: ajustar mocks y datos de prueba).
- No hay editar, desactivar ni borrar: FR-004 y el escenario 3 de la US2 quedan en crear y listar.
- Formato: 4 a 20 letras `A–Z` o dígitos; la API recorta los extremos y pasa a mayúsculas. Sin espacios interiores ni guiones.

### Idempotencia (cambia la decisión D4 de la spec 027)
- La firma que liga la `Idempotency-Key` MUST incluir el código normalizado, además de líneas, domicilio y método. Añadir, cambiar o quitar el código genera clave nueva; si no, la API responde `409` y la compra se bloquea.
- Escribirlo igual con otras mayúsculas o espacios en los extremos es el mismo código: misma clave.
- Sin código (ausente, `null` o vacío) la API se comporta como antes.
- Cambiar el código crea otro pedido; el anterior queda `PendientePago` en el historial.

### Errores
| Operación | Respuesta | Qué hace la web |
|---|---|---|
| validar | `400`, `errores.codigo` (formato, o «Ese código no está disponible.») | Mostrar el motivo; el checkout sigue sin código. |
| validar | `429`, `codigo: demasiadas_solicitudes`, `retryAfter: 60` (10 por minuto y usuaria) | Avisar y deshabilitar «Aplicar» durante la espera; no reintentar solo. |
| crear pedido | `400`, `errores.codigoCreadora` (p. ej. desactivado tras validarlo) | Mostrarlo junto al campo y permitir quitar el código y continuar. |
| alta (panel) | `409`, `codigo: codigo_creadora_duplicado`, `errores.codigo` | Error junto al campo. |
| panel | `401` / `403` | Sesión / «sin permiso». |

El código se valida y se pide antes de pasar al resumen (ahí se crea el pedido). No cambia ningún total.

Revisión contra la API (código y contrato publicado): la tabla y el formato coinciden. `retryAfter` llega en el cuerpo del `429` aunque el `ProblemDetails` del contrato no lo declara; `validar` también declara `503`.

### Orden de despliegue
La API va primero (ya está en producción). Una web que envíe el código a una API anterior lo perdería sin aviso; si se revierte la API, revertir también la web.
