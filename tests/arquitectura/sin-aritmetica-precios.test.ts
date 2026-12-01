import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { formatearPrecio } from '../../src/entidades/producto/lib/precio'

// Principio III / FR-003 / SC-002: el precio se muestra, no se calcula. Heurística por nombre «precio»/«costo».
const importe = String.raw`[\w.?]*(?:precio|costo)\w*`
const aritmetica = new RegExp(
  [
    String.raw`(?:precio|costo)\w*\)?\s+(?:[-+*/%]=?)\s`, // precio * x
    String.raw`\s(?:[-+*/%]=?)\s+${importe}`, // x + precio
    String.raw`(?:Math\.\w+|parseFloat|parseInt|Number)\([^)\n]*(?:precio|costo)`,
    String.raw`(?:precio|costo)\w*\??\.(?:toFixed|toPrecision)`,
  ].join('|'),
  'i',
)

const archivos = (d: string): string[] =>
  readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? archivos(join(d, e.name)) : [join(d, e.name)]))

it('la regla detecta aritmética con precios', () => {
  for (const mala of ['a.precioMxn * 2', 'total + v.precioMxn', 'suma += precio', 'Math.round(precioDesdeMxn)', 'v.precioMxn.toFixed(0)', 'costoBaseUsd * tasa'])
    expect(mala).toMatch(aritmetica)
})

it('ningún archivo de src hace aritmética con precios', () => {
  const fuentes = archivos('src').filter((f) => /\.(vue|ts)$/.test(f) && !/\.test\.ts$|generado/.test(f))
  const hallazgos = fuentes.flatMap((f) => readFileSync(f, 'utf8').split('\n').filter((l) => aritmetica.test(l)).map((l) => `${f}: ${l.trim()}`))
  expect(hallazgos).toEqual([])
})

it.each([[439, '$439.00'], [479, '$479.00'], [1234.5, '$1,234.50'], [null, 'Precio no disponible']])('muestra %s tal cual, en es-MX', (precio, texto) => {
  expect(formatearPrecio(precio)).toBe(texto)
})
