# Especificación 901: Facturación CFDI (DIFERIDA / FUERA DE ALCANCE)

**Estado**: diferida. No se implementa durante el proyecto integrador. **La tienda no emite CFDI ni ningún comprobante fiscal.**

## Motivo
Timbrar requiere un emisor con RFC y sellos digitales y un proveedor; el tratamiento del IVA requiere asesoría contable. No aplica a un proyecto académico con pagos de prueba.

## Situación actual en la web
No se capturan datos fiscales. El pedido muestra subtotal, envío y total en MXN tal como los entrega el API; no desglosa impuestos.

## Qué haría la web cuando se retome (campos de la plantilla)

| Elemento | Dónde | Notas |
|---|---|---|
| Solicitar factura | Detalle de un pedido pagado | Requiere endpoints en el API |
| Formulario de datos fiscales | A partir de esa solicitud | Campos de ejemplo en la plantilla |
| Estado de la factura y descarga | Detalle del pedido | Lo entrega el API; la web no calcula importes |

Formulario de ejemplo: [`docs/legal/plantilla-cfdi.md`](../../docs/legal/plantilla-cfdi.md). Los datos fiscales serían datos personales nuevos: habría que actualizar la spec 900.

## Fuera de alcance

> Sin pantallas, rutas, código ni tareas. Esta carpeta no tiene `plan.md` ni `tasks.md` a propósito.
