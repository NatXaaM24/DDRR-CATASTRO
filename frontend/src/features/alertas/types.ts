export type TipoAlerta = 'discrepancia' | 'modificacion'
export type EstadoAlerta = 'nueva' | 'leida'

export interface Alerta {
  id: string
  tipo: TipoAlerta
  estado: EstadoAlerta
  documento_id: string
  destinatario_id: string | null
  solicitud_id: string | null
  campo: string
  valor_documento: string | null
  valor_referencia: string | null
  motivo: string
  leida_en: string | null
  created_at: string
}

export interface ResumenAlertas {
  total: number
  por_estado: { estado: EstadoAlerta; total: number }[]
  por_tipo: { tipo: TipoAlerta; total: number }[]
}

export interface ResumenDocumento {
  documento_id: string
  nombre_original: string
  total: number
  nuevas: number
}

export const NOMBRES_ESTADO_ALERTA: Record<EstadoAlerta, string> = {
  nueva: 'Nuevas',
  leida: 'Leídas',
}

export const NOMBRES_TIPO_ALERTA: Record<TipoAlerta, string> = {
  discrepancia: 'Discrepancias',
  modificacion: 'Modificaciones',
}
