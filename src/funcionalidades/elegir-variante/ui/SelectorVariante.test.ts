import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { playera } from '../../../../mock/catalogo'
import { buscarVariante, imagenesDeColor, motivoSinCompra } from '../modelo/eleccion'
import SelectorVariante from './SelectorVariante.vue'

const sinXlAqua = { ...playera, variantes: playera.variantes.map((v) => (v.color === 'Aqua' && v.talla === 'XL' ? { ...v, disponible: false } : v)) }
const montar = (p = playera, color = '', talla = '') => {
  const w = mount(SelectorVariante, {
    props: {
      playera: p, color, talla,
      'onUpdate:color': (v: string) => w.setProps({ color: v }),
      'onUpdate:talla': (v: string) => w.setProps({ talla: v }),
    },
  })
  return w
}

describe('elegir variante', () => {
  it('encuentra la variante exacta', () => {
    expect(buscarVariante(playera, 'Ash', '2XL')?.varianteId).toBe('ddc5e30f-252f-41e1-b657-20fcbfcf6088')
  })
  it('imágenes del color, frente primero; sin ellas, las generales', () => {
    expect(imagenesDeColor(playera, 'Ash')).toEqual([expect.stringContaining('ash-front.png')])
    const dos = { ...playera, imagenesPorColor: [{ color: 'Ash', posicion: 'back', url: 'b' }, { color: 'Ash', posicion: 'front', url: 'f' }] }
    expect(imagenesDeColor(dos, 'Ash')).toEqual(['f', 'b'])
    expect(imagenesDeColor(dos, 'Aqua')).toEqual(playera.imagenes)
    expect(imagenesDeColor(playera, '')).toEqual(playera.imagenes)
  })
  it('indica qué falta o por qué no se puede comprar', () => {
    expect(motivoSinCompra(playera, '', '')).toBe('Elige color y talla.')
    expect(motivoSinCompra(playera, '', 'M')).toBe('Elige un color.')
    expect(motivoSinCompra(playera, 'Ash', '')).toBe('Elige una talla.')
    expect(motivoSinCompra(sinXlAqua, 'Aqua', 'XL')).toBe('Esta combinación no está disponible.')
    expect(motivoSinCompra(playera, 'Aqua', 'XL')).toBeUndefined()
  })
  it('son dos grupos de radios nativos con leyenda (teclado)', () => {
    const w = montar()
    expect(w.findAll('legend').map((l) => l.text())).toEqual(['Color', 'Talla'])
    const nombres = w.findAll('input[type="radio"]').map((i) => i.attributes('name'))
    expect(nombres).toHaveLength(7)
    expect(new Set(nombres).size).toBe(2)
  })
  it('el precio es el de la variante elegida', async () => {
    const w = montar()
    expect(w.find('[data-precio]').text()).toContain('Elige color y talla')
    await w.find('input[value="Ash"]').setValue()
    await w.find('input[value="M"]').setValue()
    expect(w.find('[data-precio]').text()).toContain('$439.00')
    await w.find('input[value="2XL"]').setValue()
    expect(w.find('[data-precio]').text()).toContain('$479.00')
  })
  it('lo no disponible se dice con texto, no solo con color, y sigue siendo elegible', async () => {
    const w = montar(sinXlAqua, 'Aqua')
    const xl = w.find('input[value="XL"]')
    expect(xl.element.parentElement!.textContent).toContain('(no disponible)')
    expect(xl.attributes('disabled')).toBeUndefined()
    await xl.setValue()
    expect(w.find('[data-precio]').text()).toContain('No disponible')
  })
  it('un color sin ninguna talla disponible se marca agotado', () => {
    const sinAsh = { ...playera, variantes: playera.variantes.map((v) => (v.color === 'Ash' ? { ...v, disponible: false } : v)) }
    expect(montar(sinAsh).find('input[value="Ash"]').element.parentElement!.textContent).toContain('(agotado)')
  })
})
