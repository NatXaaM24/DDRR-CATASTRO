import { api } from '../../lib/api'
import { parametros, type Pagina } from '../../lib/tipos'
import type {
  Alerta,
  EstadoAlerta,
  ResumenAlertas,
  ResumenDocumento,
  TipoAlerta,
} from './types'

interface Filtros {
  tipo?: TipoAlerta
  estado?: EstadoAlerta
  // Solo las dirigidas a los encargados (no los avisos a cada funcionario).
  para_encargados?: boolean
  pagina?: number
  tamano?: number
}

export function listarAlertas(filtros: Filtros = {}): Promise<Pagina<Alerta>> {
  const { para_encargados, ...resto } = filtros
  return api<Pagina<Alerta>>(
    `/alertas?${parametros({ ...resto, para_encargados: para_encargados ? 'true' : undefined })}`,
  )
}

export function marcarLeida(id: string): Promise<Alerta> {
  return api<Alerta>(`/alertas/${encodeURIComponent(id)}/leida`, {
    metodo: 'POST',
  })
}

export function marcarTodasLeidas(
  tipo?: TipoAlerta,
  paraEncargados = false,
): Promise<{ marcadas: number }> {
  return api<{ marcadas: number }>(
    `/alertas/leidas?${parametros({ tipo, para_encargados: paraEncargados ? 'true' : undefined })}`,
    { metodo: 'POST' },
  )
}

export function obtenerResumen(): Promise<ResumenAlertas> {
  return api<ResumenAlertas>('/alertas/resumen')
}

export function resumenPorDocumento(
  tamano: number,
): Promise<Pagina<ResumenDocumento>> {
  return api<Pagina<ResumenDocumento>>(
    `/alertas/resumen/documentos?${parametros({ pagina: 1, tamano })}`,
  )
}
