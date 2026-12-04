import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import AvisoVersion from './AvisoVersion.vue'

describe('aviso de versión nueva', () => {
  it('sin versión nueva, la región de estado está vacía', () => {
    expect(mount(AvisoVersion, { props: { hay: false } }).get('[role="status"]').text()).toBe('')
  })
  it('con versión nueva avisa y solo actualiza al pulsar', async () => {
    const w = mount(AvisoVersion, { props: { hay: false } })
    const region = w.get('[role="status"]').element
    await w.setProps({ hay: true })
    expect(region.textContent).toContain('Hay una versión nueva')
    expect(w.emitted('actualizar')).toBeUndefined()
    await w.get('button').trigger('click')
    expect(w.emitted('actualizar')).toHaveLength(1)
  })
  it('con una tarea en curso explica la espera y no ofrece actualizar', () => {
    const w = mount(AvisoVersion, { props: { hay: true, enCurso: true } })
    expect(w.text()).toContain('al terminar')
    expect(w.find('button').exists()).toBe(false)
  })
})
