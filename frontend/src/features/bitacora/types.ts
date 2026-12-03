export interface RegistroBitacora {
  id: string
  created_at: string
  usuario_id: string | null
  accion: string
  entidad: string
  entidad_id: string | null
  detalle: Record<string, unknown> | null
}

// Nombres legibles de las acciones que registra el backend.
export const NOMBRES_ACCION: Record<string, string> = {
  usuario_creado: 'Usuario creado',
  usuario_editado: 'Usuario editado',
  usuario_desactivado: 'Usuario eliminado',
  documento_subido: 'Documento subido',
  documento_consultado: 'Documento consultado',
  documento_alterado: 'Documento alterado',
}

export function nombreAccion(accion: string): string {
  return NOMBRES_ACCION[accion] ?? accion.replaceAll('_', ' ')
}
