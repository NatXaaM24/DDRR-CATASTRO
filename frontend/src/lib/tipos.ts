// Forma única de las listas paginadas de la API (R-BCK-8).
export interface Pagina<T> {
  items: T[]
  total: number
  pagina: number
  tamano: number
}

export function parametros(
  valores: Record<string, string | number | null | undefined>,
): string {
  const busqueda = new URLSearchParams()
  for (const [clave, valor] of Object.entries(valores)) {
    if (valor !== null && valor !== undefined && valor !== '')
      busqueda.set(clave, String(valor))
  }
  return busqueda.toString()
}
