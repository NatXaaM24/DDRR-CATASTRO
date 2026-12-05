import { api } from '../../lib/api'
import { parametros, type Pagina } from '../../lib/tipos'
import type {
  DocumentoDdrr,
  DocumentoDdrrEntrada,
  DocumentoDdrrResumen,
} from './types'

export const TAMANO_PAGINA = 20

const ruta = (id: string) => `/documentos-ddrr/${encodeURIComponent(id)}`

export function listarDocumentosDdrr(
  pagina: number,
  buscar?: string,
): Promise<Pagina<DocumentoDdrrResumen>> {
  return api<Pagina<DocumentoDdrrResumen>>(
    `/documentos-ddrr?${parametros({ pagina, tamano: TAMANO_PAGINA, buscar })}`,
  )
}

export function obtenerDocumentoDdrr(id: string): Promise<DocumentoDdrr> {
  return api<DocumentoDdrr>(ruta(id))
}

export function registrarDocumentoDdrr(
  datos: DocumentoDdrrEntrada,
): Promise<DocumentoDdrr> {
  return api<DocumentoDdrr>('/documentos-ddrr', {
    metodo: 'POST',
    cuerpo: datos,
  })
}

export function editarDocumentoDdrr(
  id: string,
  datos: DocumentoDdrrEntrada,
): Promise<DocumentoDdrr> {
  return api<DocumentoDdrr>(ruta(id), { metodo: 'PUT', cuerpo: datos })
}

// El servidor genera el PDF o el JSON y deja la exportación en la bitácora.
export function exportar(id: string, formato: 'pdf' | 'json'): Promise<Blob> {
  return api<Blob>(`${ruta(id)}/${formato}`, { formato: 'blob' })
}
