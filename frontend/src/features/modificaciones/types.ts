export type ObjetivoModificacion = 'partida' | 'predio'
export type EstadoSolicitud = 'pendiente' | 'aprobada' | 'rechazada'
export type TipoValor = 'texto' | 'ci' | 'decimal' | 'fecha' | 'codigo'

export interface CampoModificable {
  objetivo: ObjetivoModificacion
  campo: string
  etiqueta: string
  tipo: TipoValor
  afecta_ddrr: boolean
}

export interface SolicitudCrear {
  documento_id: string
  objetivo: ObjetivoModificacion
  identificador: string
  campo: string
  valor_propuesto: string
  motivo: string
}

export interface Solicitud {
  id: string
  documento_id: string
  documento_nombre: string
  solicitante_id: string
  solicitante_nombre: string
  objetivo: ObjetivoModificacion
  identificador: string
  campo: string
  campo_etiqueta: string
  valor_actual: string
  valor_propuesto: string
  motivo: string
  afecta_ddrr: boolean
  estado: EstadoSolicitud
  resuelta_por_nombre: string | null
  resuelta_en: string | null
  observacion: string | null
  created_at: string
}

export const NOMBRES_OBJETIVO: Record<ObjetivoModificacion, string> = {
  partida: 'Partida (DDRR)',
  predio: 'Predio (Catastro)',
}

export const NOMBRES_IDENTIFICADOR: Record<ObjetivoModificacion, string> = {
  partida: 'Matrícula',
  predio: 'Código catastral',
}

export const NOMBRES_ESTADO_SOLICITUD: Record<EstadoSolicitud, string> = {
  pendiente: 'Pendiente',
  aprobada: 'Aprobada',
  rechazada: 'Rechazada',
}
