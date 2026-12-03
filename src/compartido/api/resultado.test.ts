import { expect, it } from 'vitest'
import { resolver } from './resultado'

it('un 204 es éxito aunque no traiga cuerpo', async () => {
  const r = await resolver(async () => ({ data: undefined, response: new Response(null, { status: 204 }) }))
  expect(r).toEqual({ ok: true, data: undefined })
})

it('conserva codigo, detail y errores de ProblemDetails', async () => {
  const error = { codigo: 'sin_tipo_de_cambio', detail: 'No hay tipo de cambio.', errores: { cantidad: ['Máximo 10.'] } }
  const r = await resolver(async () => ({ error, response: new Response(null, { status: 503 }) }))
  expect(r).toEqual({ ok: false, estado: 503, codigo: 'sin_tipo_de_cambio', detalle: 'No hay tipo de cambio.', errores: error.errores })
})

it('sin respuesta del servidor el estado es 0', async () => {
  expect(await resolver(() => Promise.reject(new TypeError('sin red')))).toEqual({ ok: false, estado: 0 })
})
