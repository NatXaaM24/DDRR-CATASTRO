import type { Rol } from '../auth/types'

export interface Funcionario {
  id: string
  username: string
  nombre_completo: string
  rol: Rol
  activo: boolean
  created_at: string
}

export interface Conectado {
  id: string
  username: string
  nombre_completo: string
  rol: Rol
  ultima_actividad: string
}

export interface FuncionarioCrear {
  username: string
  nombre_completo: string
  password: string
  rol: Rol
}

export const NOMBRES_ROL: Record<Rol, string> = {
  funcionario: 'Funcionario',
  encargado: 'Encargado',
}
