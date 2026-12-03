import { Outlet } from 'react-router'
import { SinPermiso } from '../../components/Estados'
import type { Rol } from './types'
import { useSesion } from './useSesion'

// Protege un grupo de rutas por rol (R-FRT-6) dentro de una RutaProtegida,
// sin volver a montar el vigilante de inactividad.
export function RequiereRol({ roles }: { roles: Rol[] }) {
  const { usuario } = useSesion()
  if (!usuario || !roles.includes(usuario.rol)) return <SinPermiso />
  return <Outlet />
}
