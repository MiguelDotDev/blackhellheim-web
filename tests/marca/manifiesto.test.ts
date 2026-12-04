import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const manifiesto = () => JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'))
/** Ancho y alto de la cabecera IHDR de un PNG. */
const medidas = (ruta: string) => {
  const b = readFileSync(`public${ruta}`)
  return `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`
}

describe('manifiesto web (HU-39, etapa 1)', () => {
  it('nombre, alcance, presentación y colores de la marca', () => {
    expect(manifiesto()).toMatchObject({
      name: 'BlackHellHeim', short_name: 'BlackHellHeim', id: '/', start_url: '/', scope: '/',
      lang: 'es-MX', display: 'standalone', background_color: '#0B0B0D', theme_color: '#0B0B0D',
    })
  })
  it('declara los tres iconos, con las medidas reales de cada archivo', () => {
    const iconos: { src: string; sizes: string; type: string; purpose: string }[] = manifiesto().icons
    expect(iconos.map((i) => [i.src, i.purpose])).toEqual([
      ['/iconos/icono-192.png', 'any'], ['/iconos/icono-512.png', 'any'], ['/iconos/icono-maskable-512.png', 'maskable'],
    ])
    for (const i of iconos) {
      expect(i.type).toBe('image/png')
      expect(medidas(i.src)).toBe(i.sizes)
    }
  })
  it('index.html lo enlaza y coincide el color de tema', () => {
    const html = readFileSync('index.html', 'utf8')
    expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest" />')
    expect(html).toContain('<meta name="theme-color" content="#0B0B0D" />')
  })
})
