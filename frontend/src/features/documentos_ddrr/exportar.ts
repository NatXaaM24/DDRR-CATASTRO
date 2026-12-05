export type Formato = 'pdf' | 'json'

const TIPOS: Record<Formato, string> = {
  pdf: 'application/pdf',
  json: 'application/json',
}

// Mismo nombre que propone el servidor: solo caracteres seguros del número.
export function nombreArchivo(numeroDocumento: string, formato: Formato) {
  const seguro = numeroDocumento.replace(/[^\p{L}\p{N}-]/gu, '-')
  return `documento-ddrr-${seguro}.${formato}`
}

export function crearArchivo(
  contenido: Blob | string,
  nombre: string,
  formato: Formato,
): File {
  return new File([contenido], nombre, { type: TIPOS[formato] })
}

export function descargar(archivo: File): void {
  const url = URL.createObjectURL(archivo)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = archivo.name
  document.body.append(enlace)
  enlace.click()
  enlace.remove()
  // Se libera después: algunos navegadores leen la URL tras el clic.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * Comparte el archivo con el menú del sistema (Web Share). Devuelve
 * 'compartido', 'cancelado' (el usuario cerró el menú) o 'no_disponible' si el
 * navegador no permite compartir archivos.
 */
export async function compartirArchivo(
  archivo: File,
  titulo: string,
): Promise<'compartido' | 'cancelado' | 'no_disponible'> {
  const datos: ShareData = { files: [archivo], title: titulo }
  if (typeof navigator.canShare !== 'function' || !navigator.canShare(datos))
    return 'no_disponible'
  try {
    await navigator.share(datos)
    return 'compartido'
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError')
      return 'cancelado'
    throw error
  }
}
