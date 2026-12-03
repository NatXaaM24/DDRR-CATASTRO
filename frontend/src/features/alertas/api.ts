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
  pagina?: number
  tamano?: number
}

export function listarAlertas(filtros: Filtros = {}): Promise<Pagina<Alerta>> {
  return api<Pagina<Alerta>>(`/alertas?${parametros({ ...filtros })}`)
}

export function marcarLeida(id: string): Promise<Alerta> {
  return api<Alerta>(`/alertas/${encodeURIComponent(id)}/leida`, {
    metodo: 'POST',
  })
}

export function marcarTodasLeidas(
  tipo?: TipoAlerta,
): Promise<{ marcadas: number }> {
  return api<{ marcadas: number }>(`/alertas/leidas?${parametros({ tipo })}`, {
    metodo: 'POST',
  })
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
