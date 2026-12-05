export interface Colindancias {
  norte: string
  sur: string
  este: string
  oeste: string
}

// Lo que se envía al registrar (POST) o editar (PUT).
export interface DocumentoDdrrEntrada {
  numero_documento: string
  numero_tramite: string
  matricula: string
  superficie_m2: string
  superficie_restante_m2: string
  ubicacion: string
  denominacion: string
  colindancias: Colindancias
  catastro_nombre: string
  propietarios: string[]
  restricciones: string[]
  tramites_pendientes: string[]
}

export interface DocumentoDdrr extends DocumentoDdrrEntrada {
  id: string
  // Fechas en ISO 8601 UTC (terminan en "Z").
  fecha_registro: string
  registrado_por_id: string
  actualizado_por_id: string | null
  created_at: string
  updated_at: string
}

export interface DocumentoDdrrResumen {
  id: string
  numero_documento: string
  numero_tramite: string
  matricula: string
  denominacion: string
  fecha_registro: string
}
