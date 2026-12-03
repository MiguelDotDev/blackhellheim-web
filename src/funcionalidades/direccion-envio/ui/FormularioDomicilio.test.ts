import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { domicilioVacio } from '../lib/validar'
import FormularioDomicilio from './FormularioDomicilio.vue'

const bueno = { destinatario: 'Ana', telefono: '55 1234 5678', calle: 'Uno 1, Centro', ciudad: 'Puebla', estado: 'Puebla', codigoPostal: '01000' }
const montar = (props: Record<string, unknown> = {}) => mount(FormularioDomicilio, { attachTo: document.body, props: { modelValue: domicilioVacio(), ...props } })
afterEach(() => (document.body.innerHTML = ''))

describe('formulario de domicilio', () => {
  it('etiqueta cada campo del contrato, con ayuda en la calle', () => {
    const w = montar()
    const campos = w.findAll('input')
    expect(campos.map((c) => c.attributes('name'))).toEqual(['destinatario', 'telefono', 'calle', 'ciudad', 'estado', 'codigoPostal'])
    for (const c of campos) expect(w.find(`label[for="${c.attributes('id')}"]`).exists()).toBe(true)
    const ayuda = w.get('input[name="calle"]').attributes('aria-describedby')!
    expect(w.get(`#${ayuda}`).text()).toContain('calle, número y colonia')
    expect(w.text()).not.toMatch(/municipio/i)
  })
  it('con errores: resumen con foco, errores asociados y nada se envía', async () => {
    const w = montar()
    await w.get('form').trigger('submit')
    await flushPromises()
    const resumen = w.get('[data-resumen-errores]')
    expect(document.activeElement).toBe(resumen.element)
    expect(resumen.findAll('a')).toHaveLength(6)
    const cp = w.get('input[name="codigoPostal"]')
    expect(cp.attributes('aria-invalid')).toBe('true')
    expect(w.get(`#${cp.attributes('aria-describedby')!.split(' ').at(-1)}`).text()).toContain('El código postal debe tener cinco dígitos.')
    expect(resumen.findAll('a')[2].text()).toBe('Calle: Escribe la calle, el número y la colonia.')
    await resumen.findAll('a')[5].trigger('click')
    expect(document.activeElement).toBe(cp.element)
    expect(w.emitted('enviar')).toBeUndefined()
  })
  it('válido: emite el domicilio normalizado', async () => {
    const w = montar({ modelValue: bueno })
    await w.get('form').trigger('submit')
    expect(w.emitted('enviar')).toEqual([[{ ...bueno, telefono: '5512345678' }]])
  })
  it('muestra los errores del servidor junto a su campo y enfoca el resumen', async () => {
    const w = montar({ modelValue: bueno, erroresServidor: { codigoPostal: 'Ese código no existe.' } })
    await flushPromises()
    const cp = w.get('input[name="codigoPostal"]')
    expect(w.get(`#${cp.attributes('aria-describedby')!.split(' ').at(-1)}`).text()).toContain('Ese código no existe.')
    expect(document.activeElement).toBe(w.get('[data-resumen-errores]').element)
  })
})
