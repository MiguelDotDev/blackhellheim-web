import { expect, it } from 'vitest'
import { normalizarCodigo } from './normalizar'

it.each([
  [' ana10 ', 'ANA10'], ['ABCD', 'ABCD'], ['a'.repeat(20), 'A'.repeat(20)],
  ['abc', undefined], ['a'.repeat(21), undefined], ['ANA 10', undefined], ['ANA-10', undefined], ['AÑA10', undefined],
  // Pasarían a ASCII con mayúsculas: el formato se valida antes, como en el API.
  ['straße', undefined], ['ınes10', undefined], ['', undefined], ['   ', undefined],
])('normaliza %j como el API', (texto, esperado) => expect(normalizarCodigo(texto)).toBe(esperado))
