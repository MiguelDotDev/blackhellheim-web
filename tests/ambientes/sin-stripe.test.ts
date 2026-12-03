import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

const archivos = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? archivos(join(dir, n)) : [join(dir, n)]))

// `dist` solo se revisa si ya se compiló.
it('sin stripe.js ni claves de Stripe en src ni dist (FR-002)', () => {
  const malos = ['src', 'dist'].filter((d) => existsSync(d)).flatMap(archivos)
    .filter((f) => /js\.stripe\.com|@stripe\/|\b[spr]k_(live|test)_|whsec_/.test(readFileSync(f, 'utf8')))
  expect(malos).toEqual([])
})
