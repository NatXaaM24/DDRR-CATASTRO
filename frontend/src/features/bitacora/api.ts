import { api } from '../../lib/api'
import { parametros, type Pagina } from '../../lib/tipos'
import type { RegistroBitacora } from './types'

export const TAMANO_PAGINA = 25

export interface FiltrosBitacora {
  accion?: string
  usuario_id?: string
  desde?: string | null
  hasta?: string | null
}

export function listarBitacora(
  pagina: number,
  filtros: FiltrosBitacora,
): Promise<Pagina<RegistroBitacora>> {
  return api<Pagina<RegistroBitacora>>(
    `/bitacora?${parametros({ pagina, tamano: TAMANO_PAGINA, ...filtros })}`,
  )
}
