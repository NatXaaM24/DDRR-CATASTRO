import { api } from '../../lib/api'
import { parametros, type Pagina } from '../../lib/tipos'
import type { Conectado, Funcionario, FuncionarioCrear } from './types'

export const TAMANO_PAGINA = 20

export function listarFuncionarios(filtros: {
  pagina: number
  tamano?: number
  activo?: boolean
  buscar?: string
}): Promise<Pagina<Funcionario>> {
  return api<Pagina<Funcionario>>(
    `/funcionarios?${parametros({
      pagina: filtros.pagina,
      tamano: filtros.tamano ?? TAMANO_PAGINA,
      activo: filtros.activo === undefined ? undefined : String(filtros.activo),
      buscar: filtros.buscar,
    })}`,
  )
}

export function crearFuncionario(
  datos: FuncionarioCrear,
): Promise<Funcionario> {
  return api<Funcionario>('/funcionarios', { metodo: 'POST', cuerpo: datos })
}

// El backend no borra la fila (conserva su historial): la desactiva.
export function eliminarFuncionario(id: string): Promise<void> {
  return api<void>(`/funcionarios/${encodeURIComponent(id)}`, {
    metodo: 'DELETE',
  })
}

export function listarConectados(tamano = 100): Promise<Pagina<Conectado>> {
  return api<Pagina<Conectado>>(
    `/funcionarios/conectados?${parametros({ pagina: 1, tamano })}`,
  )
}
