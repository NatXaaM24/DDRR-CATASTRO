import { useQuery } from '@tanstack/react-query'
import { listarAlertas } from '../alertas/api'
import type { Rol } from '../auth/types'
import { listarSolicitudes } from './api'

// Sin WebSocket todavía (T-6.2), se consulta cada 30 s.
export const REFRESCO_MS = 30_000

/**
 * Lo que el usuario tiene por atender en Modificaciones: para el encargado,
 * las solicitudes pendientes de aprobar; para el funcionario, los avisos sin
 * leer de sus solicitudes resueltas.
 */
export function useContadorModificaciones(rol: Rol | undefined) {
  const encargado = rol === 'encargado'
  const consulta = useQuery({
    queryKey: encargado
      ? ['modificaciones', 'pendientes', 'contador']
      : ['alertas', 'lista', 'modificacion', 'contador'],
    queryFn: async () =>
      encargado
        ? (await listarSolicitudes({ estado: 'pendiente', tamano: 1 })).total
        : (
            await listarAlertas({
              tipo: 'modificacion',
              estado: 'nueva',
              tamano: 1,
            })
          ).total,
    enabled: rol !== undefined,
    refetchInterval: REFRESCO_MS,
  })
  return consulta.data
}
