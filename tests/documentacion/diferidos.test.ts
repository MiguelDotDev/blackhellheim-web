import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const leer = (ruta: string) => readFileSync(ruta, 'utf8')

describe('HU-44: specs diferidos y plantillas', () => {
  it.each(['900-aviso-privacidad-diferido', '901-cfdi-diferido'])('specs/%s está marcada y no tiene nada ejecutable', (carpeta) => {
    expect(readdirSync(`specs/${carpeta}`)).toEqual(['spec.md'])
    const spec = leer(`specs/${carpeta}/spec.md`)
    expect(spec.split('\n')[0]).toContain('DIFERIDA / FUERA DE ALCANCE')
    expect(spec).not.toContain('- [ ]')
  })
  it.each(['plantilla-aviso-privacidad.md', 'plantilla-cfdi.md'])('docs/legal/%s se declara ejemplo no vigente', (nombre) => {
    const texto = leer(`docs/legal/${nombre}`)
    expect(texto).toContain('FUERA DE ALCANCE')
    expect(texto).toContain('DOCUMENTO DE EJEMPLO, NO VIGENTE')
    expect(texto).not.toContain('- [ ]')
  })
  it('el inventario nombra todo lo que el navegador guarda', () => {
    const ruta = 'specs/044-specs-diferidos/inventario-navegador.md'
    expect(existsSync(ruta)).toBe(true)
    const texto = leer(ruta)
    for (const nombre of ['bhh-carrito', 'bhh-sin-conexion', 'workbox-expiration', 'workbox-precache', 'imagenes-catalogo', 'vue-router:scroll', '`refresh`', 'localStorage'])
      expect(texto).toContain(nombre)
  })
  // Si el código empieza a guardar en un sitio nuevo, hay que actualizar el inventario.
  it('solo los archivos inventariados abren almacenamiento del navegador', () => {
    const usan = readdirSync('src', { recursive: true, encoding: 'utf8' })
      .filter((f) => /\.(ts|vue)$/.test(f) && !/\.test\.ts$|generado|ayudas/.test(f))
      .filter((f) => /indexedDB\.open|localStorage|sessionStorage|document\.cookie|caches\.open/.test(leer(`src/${f}`)))
      .sort()
    expect(usan).toEqual(['compartido/lib/almacen-local.ts', 'entidades/carrito/api/local.ts'])
  })
})
