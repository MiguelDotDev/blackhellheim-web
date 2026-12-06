# Formulario de datos fiscales para CFDI (PLANTILLA)

> **FUERA DE ALCANCE · DOCUMENTO DE EJEMPLO, NO VIGENTE.** No es un comprobante fiscal. Campos y reglas deben confirmarse con asesoría contable y la normativa vigente del SAT. Ver `specs/901-cfdi-diferido`.

| Campo del formulario | Control previsto | Valor |
|---|---|---|
| Pedido | Solo lectura | [identificador] |
| RFC de quien recibe | Texto | [ ] |
| Nombre o razón social | Texto | [ ] |
| Código postal del domicilio fiscal | Texto numérico | [ ] |
| Régimen fiscal | Lista (catálogo del SAT) | [ ] |
| Uso del CFDI | Lista (catálogo del SAT) | [ ] |
| Correo para recibir la factura | Correo | [ ] |
| Forma y método de pago | Solo lectura | [ ] |
| Subtotal, envío, impuestos y total (MXN) | Solo lectura, del API | [por definir: hoy no se desglosan impuestos] |
