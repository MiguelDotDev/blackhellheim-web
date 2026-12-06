import { createPinia, setActivePinia } from 'pinia'
import { expect, it } from 'vitest'
import { createMemoryHistory } from 'vue-router'
import { crearEnrutador } from '.'

it('/notificaciones exige sesión y vuelve ahí tras acceder', async () => {
  setActivePinia(createPinia())
  const enrutador = crearEnrutador(createMemoryHistory())
  await enrutador.push('/notificaciones')
  expect(enrutador.currentRoute.value).toMatchObject({ name: 'acceso', query: { destino: '/notificaciones' } })
})
