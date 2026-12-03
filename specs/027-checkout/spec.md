# Especificación de la funcionalidad: Checkout con dirección mexicana y envío cotizado (HU-27)

**Rama de trabajo**: `sprint/07` · **Creada**: 2026-11-11 · **Estado**: Borrador
**Historia**: HU-27 · **Sprint**: 7 · **Repos**: web · **Componente**: FE · **Depende de**: HU-14, HU-23, HU-24
**Bloqueado por**: HU-14 (sesión), HU-23 y HU-24 (carrito); contrato del API de checkout y envío (historias 26 y 27 del API)
**Entrada**: «Como cliente, quiero un checkout con dirección mexicana, envío cotizado y resumen, y que me pida iniciar sesión si no la tengo. Criterio: un visitante que llega al pago es enviado a iniciar sesión o registrarse y regresa al checkout con el carrito intacto; muestra el total antes de pagar. El botón Pagar se conecta en la historia 29.»

## Escenarios de usuario y pruebas *(obligatorio)*

### Historia de usuario 1 - Exigir sesión sin perder el carrito (Prioridad: P1)

1. **Dado** un visitante con carrito, **Cuando** va al checkout, **Entonces** es enviado a `/acceso?destino=/checkout` y, tras iniciar sesión o registrarse, regresa con el carrito intacto (fusionado).
2. **Dado** un cliente con sesión y carrito vacío, **Cuando** abre el checkout, **Entonces** se le lleva al catálogo con un aviso.

### Historia de usuario 2 - Dirección mexicana (Prioridad: P1)

1. **Dado** el formulario, **Cuando** captura destinatario, teléfono, calle (ayuda «calle, número y colonia»), ciudad, estado y código postal, **Entonces** cada campo se valida (obligatorios, código postal de 5 dígitos, teléfono de 10) con errores por campo y un resumen de errores que recibe el foco.
2. **Dado** el formulario, **Entonces** no hay campos de colonia ni municipio ni sugerencias por código postal: el contrato no los tiene. El estado es opcional para cotizar, pero obligatorio aquí porque lo exige el pedido.
3. **Dado** errores del servidor, **Cuando** guarda, **Entonces** se muestran junto a su campo.

### Historia de usuario 3 - Envío cotizado y resumen con total (Prioridad: P1)

1. **Dado** una dirección válida, **Cuando** se cotiza, **Entonces** se muestran las opciones de envío y su costo tal como las devuelve el backend.
2. **Dado** una opción elegida, **Cuando** pide el resumen, **Entonces** se crea el pedido (`POST /pedidos`) y el resumen muestra líneas, envío y total devueltos por el backend antes de pagar. Después vendrá «Pagar» (HU-29).
3. **Dado** que cambia el carrito o la dirección, **Cuando** ocurre, **Entonces** se vuelve a cotizar y el total anterior se descarta.
4. **Dado** un pedido ya intentado, **Cuando** se repite con el mismo contenido, **Entonces** se reutiliza la `Idempotency-Key` (el API responde 200 con el mismo pedido); si cambian el carrito, el domicilio o el método de envío, se genera una nueva.
5. **Dado** el pedido creado, **Entonces** el API ya vació el carrito y la web no lo restaura.
6. **Dado** un error 400, 409, 502, 503 o 504, **Entonces** se muestra el `detail` del ProblemDetails (y los errores por campo) y no se afirma nada sobre el carrito (corregido en HU-29: tras una respuesta perdida, un intento anterior pudo haberlo vaciado).
7. **Dado** que al crear el pedido se pierde la respuesta o llega un 5xx, **Entonces** no se afirma nada sobre el carrito: se muestra (tras el `detail`, si llega) «No pudimos confirmar si se creó tu pedido. Vuelve a intentarlo; si ya existe, usaremos el mismo.» y se vuelve a leer el carrito del servidor.
8. **Dado** que se llega a `/acceso` con destino, o se sale de él, **Entonces** el foco va al título de la página nueva y se anuncia el cambio.

### Casos límite

- Cotización que falla o tarda: mensaje con reintento; el botón Pagar no se habilita sin total válido.
- Variante sin existencia al llegar al pago: se avisa y se vuelve al carrito.
- Sesión caducada durante el checkout: se renueva sola (HU-14) y se conserva lo capturado.
- Respuesta perdida al crear el pedido (carrito ya vaciado): se reintenta con la misma clave y las mismas líneas.
- Cambiar domicilio o envío después de creado el pedido crea otro pedido con clave nueva; el anterior queda pendiente de pago.
- Direcciones guardadas: fuera de alcance salvo que el contrato las ofrezca.
- El botón Pagar queda como punto de enganche de HU-29 (deshabilitado con aviso hasta entonces).

## Requisitos *(obligatorio)*

- **FR-001**: Ruta `/checkout` con `meta.requiereSesion` y retorno por `destino` validado con `destinoSeguro` (HU-14).
- **FR-008**: «Comprar ahora» del detalle agrega 1 unidad de la variante elegida al carrito y lleva a `/checkout`.
- **FR-009**: El total sale solo de la respuesta de `POST /pedidos`.
- **FR-002**: El resumen y el total MUST venir del backend; la web no suma ni calcula impuestos, envío o descuentos (principio III).
- **FR-003**: Formulario de dirección mexicana con validación de formato y accesible (principio VII).
- **FR-004**: La cotización MUST usar la operación del contrato del API de envío (HU-26/27 api) y volver a pedirse al cambiar dirección o carrito.
- **FR-005**: Al enviar la orden solo se mandan identificadores de variante, cantidades, dirección y opción de envío elegida; nunca precios.
- **FR-006**: Slices `funcionalidades/direccion-envio`, `funcionalidades/cotizar-envio` y `paginas/checkout`.
- **FR-007**: Gancho `onPagar` para HU-29.

## Criterios de éxito

- **SC-001**: Un visitante termina de capturar dirección y ver el total en menos de 3 minutos.
- **SC-002**: 0 cálculos de dinero en el cliente (prueba/regla).
- **SC-003**: Retorno al checkout con el carrito intacto en el 100 % de los casos de prueba.

## Supuestos

- El API ofrece cotización de envío y resumen/total (según las historias del API de checkout, 26 y 27 api); la web remite a su contrato.
- Solo México y MXN.
- Autocompletado por código postal solo si el contrato lo trae.
