import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'

const contrato = 'specs/038-admin-pedidos/contratos/openapi.json'
const versionado = readFileSync('src/compartido/api/generado/esquema.d.ts', 'utf8')

it('los tipos versionados corresponden al contrato', () => {
  const salida = join(mkdtempSync(join(tmpdir(), 'esquema-')), 'esquema.d.ts')
  execFileSync('node_modules/.bin/openapi-typescript', [contrato, '-o', salida], { stdio: 'pipe' })
  expect(readFileSync(salida, 'utf8')).toBe(versionado)
})

it('los tipos de la lista de deseos corresponden a su contrato', () => {
  const salida = join(mkdtempSync(join(tmpdir(), 'deseos-')), 'deseos.d.ts')
  execFileSync('node_modules/.bin/openapi-typescript', ['specs/036-lista-deseos/contratos/openapi.yaml', '-o', salida], { stdio: 'pipe' })
  expect(readFileSync(salida, 'utf8')).toBe(readFileSync('src/compartido/api/generado/deseos.d.ts', 'utf8'))
})

it('los tipos de las reseñas corresponden a su contrato', () => {
  const salida = join(mkdtempSync(join(tmpdir(), 'resenas-')), 'resenas.d.ts')
  execFileSync('node_modules/.bin/openapi-typescript', ['specs/037-resenas/contratos/openapi.yaml', '-o', salida], { stdio: 'pipe' })
  expect(readFileSync(salida, 'utf8')).toBe(readFileSync('src/compartido/api/generado/resenas.d.ts', 'utf8'))
})

it('empieza con la cabecera de archivo generado', () => {
  expect(versionado).toMatch(/^\/\*\*\n \* This file was auto-generated/)
})

it('los tipos de las notificaciones corresponden a su contrato', () => {
  const salida = join(mkdtempSync(join(tmpdir(), 'notificaciones-')), 'notificaciones.d.ts')
  execFileSync('node_modules/.bin/openapi-typescript', ['specs/035-notificaciones/contratos/openapi.yaml', '-o', salida], { stdio: 'pipe' })
  expect(readFileSync(salida, 'utf8')).toBe(readFileSync('src/compartido/api/generado/notificaciones.d.ts', 'utf8'))
})

it('los tipos del seguimiento de envíos corresponden a su contrato', () => {
  const salida = join(mkdtempSync(join(tmpdir(), 'pedidos-')), 'pedidos.d.ts')
  execFileSync('node_modules/.bin/openapi-typescript', ['specs/033-confirmacion-pedido/contratos/openapi.yaml', '-o', salida], { stdio: 'pipe' })
  expect(readFileSync(salida, 'utf8')).toBe(readFileSync('src/compartido/api/generado/pedidos.d.ts', 'utf8'))
})
