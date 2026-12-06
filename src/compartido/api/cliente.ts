import createClient from 'openapi-fetch'
import { leerEntorno } from '../lib'
import type { paths as rutasDeseos } from './generado/deseos'
import type { paths } from './generado/esquema'
import type { paths as rutasNotificaciones } from './generado/notificaciones'
import type { paths as rutasResenas } from './generado/resenas'
import { crearMiddlewareSesion, type OpcionesSesion } from './middleware-sesion'

/** El refresh viaja en cookie HttpOnly, por eso `credentials: 'include'`. Con `sesion` añade token y renueva en 401. */
export function crearClienteApi(urlBase: string = leerEntorno().urlApi, sesion?: OpcionesSesion) {
  const cliente = createClient<paths & rutasDeseos & rutasResenas & rutasNotificaciones>({ baseUrl: urlBase, credentials: 'include' })
  if (sesion) cliente.use(crearMiddlewareSesion(sesion))
  return cliente
}
