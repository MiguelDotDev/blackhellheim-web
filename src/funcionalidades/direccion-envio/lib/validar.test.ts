import { describe, expect, it } from 'vitest'
import { domicilioVacio, erroresDeServidor, normalizar, validarDomicilio } from './validar'

const bueno = { destinatario: 'Ana', telefono: '5512345678', calle: 'Uno 1, Centro', ciudad: 'Puebla', estado: 'Puebla', codigoPostal: '01000' }

describe('validación del domicilio', () => {
  it('exige todos los campos del contrato y ninguno más', () => {
    expect(Object.keys(validarDomicilio(domicilioVacio())).sort()).toEqual(Object.keys(bueno).sort())
    expect(validarDomicilio(bueno)).toEqual({})
  })
  it('cada campo vacío dice qué falta, con palabras propias', () => {
    expect(validarDomicilio(domicilioVacio())).toEqual({
      destinatario: 'Escribe el nombre de quien recibe.',
      telefono: 'Escribe un teléfono de contacto.',
      calle: 'Escribe la calle, el número y la colonia.',
      ciudad: 'Escribe la ciudad.',
      estado: 'Escribe el estado.',
      codigoPostal: 'El código postal debe tener cinco dígitos.',
    })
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
