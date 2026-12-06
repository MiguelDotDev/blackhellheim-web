# Especificación 900: Aviso de privacidad (DIFERIDA / FUERA DE ALCANCE)

**Estado**: diferida. No se implementa durante el proyecto integrador. **Hoy la web no tiene aviso de privacidad publicado ni registra aceptación alguna, y este documento no acredita cumplimiento legal.**

## Motivo
La protección de datos personales (confirmar con asesoría la ley y los requisitos vigentes) debe atenderse antes de operar comercialmente. El proyecto es académico.

**Riesgo abierto**: la tienda está desplegada y el registro es público; nada impide que alguien capture datos reales.

## Qué haría la web cuando se retome (campos de la plantilla)

| Elemento | Dónde | Notas |
|---|---|---|
| Enlace al aviso | Pie de página y formulario de registro | Hoy no existen |
| Casilla de aceptación, sin marcar por omisión | Alta de cuenta | El API tendría que guardar versión y fecha |
| Solicitudes ARCO | Pantalla propia | Requiere procedimiento y endpoints en el API |
| Borrar datos locales | Pantalla de cuenta | Ver el inventario |

Texto de ejemplo: [`docs/legal/plantilla-aviso-privacidad.md`](../../docs/legal/plantilla-aviso-privacidad.md). Lo que guarda el navegador: [inventario](../044-specs-diferidos/inventario-navegador.md). Los datos del servidor se inventarían en la spec 900 del repo `blackhellheim-api`.

## Fuera de alcance

> Sin pantallas, rutas, código ni tareas. Esta carpeta no tiene `plan.md` ni `tasks.md` a propósito.
