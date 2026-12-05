import { useQueryClient } from '@tanstack/react-query'

// Tras solicitar o resolver cambian solicitudes, avisos, registros y, al
// aprobar, los datos de DDRR y Catastro.
export function useInvalidarModificaciones() {
  const queryClient = useQueryClient()
  return () => {
    for (const clave of [
      'modificaciones',
      'alertas',
      'bitacora',
      'ddrr',
      'catastro',
    ])
      void queryClient.invalidateQueries({ queryKey: [clave] })
  }
}
