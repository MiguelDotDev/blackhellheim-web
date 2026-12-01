import { describe, expect, it } from 'vitest'
import { responder } from '../../mock/respuestas.ts'

const listar = (consulta: Record<string, string> = {}) => responder('GET', '/catalogo/playeras', { consulta })
const total = (consulta: Record<string, string>) => (listar(consulta).cuerpo as { total: number }).total

describe('mock del catálogo', () => {
  it('lista sin sesión la playera de producción', () => {
    expect(listar()).toMatchObject({ estado: 200, cuerpo: { pagina: 1, tamano: 12, total: 1, elementos: [{ slug: 'playera-de-prueba-colorida', precioDesdeMxn: 439 }] } })
  })
  it('el detalle trae 10 variantes con varianteId e imágenes por color', () => {
    const r = responder('GET', '/catalogo/playeras/playera-de-prueba-colorida')
    const d = r.cuerpo as { variantes: { varianteId: string; talla: string; precioMxn: number }[]; imagenesPorColor: { color: string; posicion: string }[] }
    expect(r.estado).toBe(200)
    expect(new Set(d.variantes.map((v) => v.varianteId)).size).toBe(10)
    expect(d.variantes.every((v) => v.precioMxn === (v.talla === '2XL' ? 479 : 439))).toBe(true)
    expect(d.imagenesPorColor.map((i) => `${i.color} ${i.posicion}`)).toEqual(['Aqua front', 'Ash front'])
  })
  it('slug inexistente → 404', () => {
    expect(responder('GET', '/catalogo/playeras/no-existe')).toMatchObject({ estado: 404, cuerpo: { codigo: 'recurso_no_encontrado' } })
  })
  it.each([
    [{ texto: 'PRUEBA' }, 1], [{ texto: 'inicial' }, 1], [{ texto: 'zzz' }, 0],
    [{ color: 'aqua' }, 1], [{ color: 'rojo' }, 0], [{ talla: '2xl' }, 1], [{ talla: 'XXXL' }, 0],
    [{ precioMin: '480' }, 0], [{ precioMax: '438' }, 0], [{ precioMax: '439' }, 1],
    [{ precioMin: '440', precioMax: '470' }, 0], [{ precioMin: '460', precioMax: '500' }, 1],
    [{ talla: 'S', precioMin: '479' }, 0], [{ orden: 'precio_desc' }, 1],
  ] as [Record<string, string>, number][])('filtra %o → %i', (consulta, esperado) => {
    expect(total(consulta)).toBe(esperado)
  })
  it('pagina: fuera de rango devuelve vacío conservando el total', () => {
    expect(listar({ pagina: '2' }).cuerpo).toMatchObject({ pagina: 2, total: 1, elementos: [] })
  })
  it.each([
    [{ orden: 'zzz' }, 'orden'], [{ pagina: '0' }, 'pagina'], [{ tamano: '51' }, 'tamano'],
    [{ precioMin: '-1' }, 'precioMin'], [{ precioMin: '500', precioMax: '400' }, 'precioMin'],
  ] as [Record<string, string>, string][])('%o → 400 en %s', (consulta, campo) => {
    expect(listar(consulta)).toMatchObject({ estado: 400, cuerpo: { errores: { [campo]: expect.any(Array) } } })
  })
})
