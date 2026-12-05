import { api } from '../../lib/api'
import { parametros, type Pagina } from '../../lib/tipos'
import type {
  CampoModificable,
  EstadoSolicitud,
  Solicitud,
  SolicitudCrear,
} from './types'

export const TAMANO_PAGINA = 20

export function listarCampos(): Promise<CampoModificable[]> {
  return api<CampoModificable[]>('/modificaciones/campos')
}

export function solicitarModificacion(
  datos: SolicitudCrear,
): Promise<Solicitud> {
  return api<Solicitud>('/modificaciones', { metodo: 'POST', cuerpo: datos })
}

export function listarSolicitudes(
  filtros: {
    estado?: EstadoSolicitud
    documento_id?: string
    pagina?: number
    tamano?: number
  } = {},
): Promise<Pagina<Solicitud>> {
  return api<Pagina<Solicitud>>(
    `/modificaciones?${parametros({
      tamano: TAMANO_PAGINA,
      ...filtros,
    })}`,
  )
}

export function aprobarSolicitud(
  id: string,
  observacion?: string,
): Promise<Solicitud> {
  return api<Solicitud>(`/modificaciones/${encodeURIComponent(id)}/aprobar`, {
    metodo: 'POST',
    cuerpo: { observacion: observacion || null },
  })
}

export function rechazarSolicitud(
  id: string,
  observacion: string,
): Promise<Solicitud> {
  return api<Solicitud>(`/modificaciones/${encodeURIComponent(id)}/rechazar`, {
    metodo: 'POST',
    cuerpo: { observacion },
  })
}
