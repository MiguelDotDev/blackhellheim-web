import { spawnSync } from 'node:child_process'
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

// `az` falso: la web no existe todavía; registra los argumentos de `create`.
const AZ_FALSO = `#!/bin/sh
case "$*" in
  "containerapp create"*) echo "$*" > "$REGISTRO" ;;
  *"env show"*) echo region-prueba ;;
  *"-n bhh-api"*fqdn*) echo "$FQDN_API" ;;
  *"-n bhh-web"*fqdn*) echo web.ejemplo.test ;;
  *"-n bhh-web"*) exit 1 ;;
esac
`

const dir = mkdtempSync(join(tmpdir(), 'bhh-az-'))
const registro = join(dir, 'create.txt')
writeFileSync(join(dir, 'az'), AZ_FALSO)
chmodSync(join(dir, 'az'), 0o755)

const correr = (fqdn: string) =>
  spawnSync('bash', ['scripts/azure/crear-web.sh'], {
    encoding: 'utf8',
    env: { PATH: `${dir}:${process.env.PATH ?? ''}`, REGISTRO: registro, FQDN_API: fqdn },
  })

describe('crear-web.sh', () => {
  afterEach(() => rmSync(registro, { force: true }))

  it('configura API_URL por HTTPS con el FQDN del API', () => {
    expect(correr('api.ejemplo.test').status).toBe(0)
    expect(readFileSync(registro, 'utf8')).toContain('API_URL=https://api.ejemplo.test ')
  })
  it('falla sin crear la web si el API no tiene FQDN', () => {
    const r = correr('')
    expect(r.status).not.toBe(0)
    expect(r.stderr).toMatch(/sin FQDN/)
    expect(() => readFileSync(registro)).toThrow()
  })
})
