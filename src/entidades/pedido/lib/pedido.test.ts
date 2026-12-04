import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { ETIQUETAS_ESTADO, etiquetaEstado } from './estado'
import { formatearFecha } from './fecha'

const contrato = JSON.parse(readFileSync('specs/033-confirmacion-pedido/contratos/openapi.json', 'utf8'))

it.each(['PedidoDto', 'PedidoResumenDto'])('todo estado de %s tiene etiqueta', (esquema) => {
  expect(Object.keys(ETIQUETAS_ESTADO).sort()).toEqual([...contrato.components.schemas[esquema].properties.estado.enum].sort())
})
it.each(['Raro', '', 'toString'])('estado desconocido %j: texto genérico', (e) => {
  expect(etiquetaEstado(e)).toBe('Estado no reconocido')
})
it('fecha en hora del centro de México', () => {
  expect(formatearFecha('2026-01-01T03:30:00Z')).toMatch(/31 de diciembre de 2025.*9:30/)
  expect(formatearFecha('no es fecha')).toBe('Fecha no disponible')
})
