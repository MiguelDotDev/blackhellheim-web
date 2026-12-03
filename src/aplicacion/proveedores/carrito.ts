import { watch } from 'vue'
import { useCarrito } from '@/entidades/carrito'
import { useSesion } from '@/entidades/sesion'
import { crearApiConSesion } from './api'

/** Une sesión y carrito. Llamar una vez, tras la renovación inicial. */
export function conectarCarrito() {
  const sesion = useSesion()
  const carrito = useCarrito()
  const conectar = () => void carrito.conectar(crearApiConSesion())
  // Gancho de HU-14: un solo disparo por inicio de sesión (dos fusiones sumarían dos veces).
  sesion.alIniciarSesion(conectar)
  watch(() => sesion.activa, (activa) => {
    if (!activa) void carrito.desconectar()
  })
  // La renovación inicial no dispara el gancho: aquí se reintenta lo que quedara sin fusionar.
  if (sesion.activa) conectar()
  else void carrito.cargar()
}
