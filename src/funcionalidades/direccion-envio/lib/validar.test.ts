import { describe, expect, it } from 'vitest'
import { domicilioVacio, erroresDeServidor, normalizar, validarDomicilio } from './validar'

const bueno = { destinatario: 'Ana', telefono: '5512345678', calle: 'Uno 1, Centro', ciudad: 'Puebla', estado: 'Puebla', codigoPostal: '01000' }

describe('validación del domicilio', () => {
  it('exige todos los campos del contrato y ninguno más', () => {
    expect(Object.keys(validarDomicilio(domicilioVacio())).sort()).toEqual(Object.keys(bueno).sort())
    expect(validarDomicilio(bueno)).toEqual({})
  })
  it.each(['1234', '123456', 'abcde'])('rechaza el código postal %s', (codigoPostal) => {
    expect(validarDomicilio({ ...bueno, codigoPostal }).codigoPostal).toContain('cinco dígitos')
  })
  it('el teléfono lleva 10 dígitos; los separadores se quitan', () => {
    expect(validarDomicilio({ ...bueno, telefono: '551234567' }).telefono).toContain('10 dígitos')
    expect(validarDomicilio({ ...bueno, telefono: '55 1234-567a' }).telefono).toContain('10 dígitos')
    expect(normalizar({ ...bueno, telefono: '(55) 1234-5678', ciudad: '  Puebla ' })).toMatchObject({ telefono: '5512345678', ciudad: 'Puebla' })
  })
  it('traduce los errores del API a cada campo', () => {
    expect(erroresDeServidor({ 'domicilio.codigoPostal': ['CP malo'], 'domicilio.ciudad': ['Falta'], lineas: ['x'] })).toEqual({ codigoPostal: 'CP malo', ciudad: 'Falta' })
  })
})
