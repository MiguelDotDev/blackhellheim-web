export const FORMATO_CODIGO = 'El código tiene de 4 a 20 letras o números.'

/** Como el API: extremos recortados, solo A–Z y dígitos (validado antes de pasar a mayúsculas); undefined si no cumple. */
export function normalizarCodigo(texto: string) {
  const recortado = texto.trim()
  return /^[A-Za-z0-9]{4,20}$/.test(recortado) ? recortado.toUpperCase() : undefined
}
