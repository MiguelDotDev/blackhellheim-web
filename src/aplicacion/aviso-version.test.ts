import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory } from 'vue-router'
import { afterEach, describe, expect, it } from 'vitest'
import App from './App.vue'
import { crearEnrutador } from './enrutador'
import { hayVersionNueva } from './pwa'

afterEach(() => (hayVersionNueva.value = false))

async function en(ruta: string) {
  const enrutador = crearEnrutador(createMemoryHistory())
  enrutador.addRoute({ path: '/checkout', name: 'checkout', component: { template: '<p />' } }) // sin guardia
  await enrutador.push(ruta)
  hayVersionNueva.value = true
  const w = mount(App, { global: { plugins: [createPinia(), enrutador] } })
  await flushPromises()
  return w.get('[data-aviso-version]')
}

describe('App y la versión nueva', () => {
  it('fuera del checkout ofrece actualizar', async () => {
    expect((await en('/')).find('button').exists()).toBe(true)
  })
  it('en el checkout no ofrece recargar', async () => {
    expect((await en('/checkout')).find('button').exists()).toBe(false)
  })
})
