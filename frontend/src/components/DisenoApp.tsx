import { NavLink, Outlet } from 'react-router'
import { useSesion } from '../features/auth/useSesion'
import type { Rol } from '../features/auth/types'
import { useContadorModificaciones } from '../features/modificaciones/useContadorModificaciones'
import {
  IconoCampana,
  IconoDocumento,
  IconoFormulario,
  IconoInicio,
  IconoLibro,
  IconoMapa,
  IconoPanel,
  IconoSalir,
  IconoUsuarios,
} from './Iconos'
import { Marca } from './Marca'

const NOMBRES_ROL = { funcionario: 'Funcionario', encargado: 'Encargado' }

// `roles`: si se indica, el enlace solo se muestra a esos roles.
// `contador`: muestra junto al enlace lo pendiente de atender.
const ENLACES: {
  a: string
  texto: string
  icono: typeof IconoInicio
  fin: boolean
  roles?: Rol[]
  contador?: boolean
}[] = [
  { a: '/', texto: 'Inicio', icono: IconoInicio, fin: true },
  {
    a: '/panel',
    texto: 'Panel',
    icono: IconoPanel,
    fin: false,
    roles: ['encargado'],
  },
  { a: '/documentos', texto: 'Documentos', icono: IconoDocumento, fin: false },
  {
    a: '/registro-ddrr',
    texto: 'Registro DDRR',
    icono: IconoFormulario,
    fin: false,
  },
  {
    a: '/ddrr-catastro',
    texto: 'DDRR y Catastro',
    icono: IconoMapa,
    fin: false,
  },
  {
    a: '/modificaciones',
    texto: 'Modificaciones',
    icono: IconoCampana,
    fin: false,
    contador: true,
  },
  {
    a: '/funcionarios',
    texto: 'Funcionarios',
    icono: IconoUsuarios,
    fin: false,
    roles: ['encargado'],
  },
  {
    a: '/bitacora',
    texto: 'Registros',
    icono: IconoLibro,
    fin: false,
    roles: ['encargado'],
  },
]

function Contador({ total }: { total: number | undefined }) {
  if (!total) return null
  return (
    <span
      className="ml-0.5 inline-flex min-w-5 items-center justify-center rounded-full bg-amber-500 px-1.5 text-[11px] leading-5 font-semibold text-white tabular-nums"
      aria-label={`${total} por atender`}
    >
      {total > 99 ? '99+' : total}
    </span>
  )
}

function iniciales(nombre: string): string {
  return nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0]?.toUpperCase())
    .join('')
}

export function DisenoApp() {
  const { usuario, cerrarSesion } = useSesion()
  const enlaces = ENLACES.filter(
    ({ roles }) => !roles || (usuario && roles.includes(usuario.rol)),
  )
  const pendientes = useContadorModificaciones(usuario?.rol)

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 print:hidden border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6">
          <Marca />

          <nav className="ml-2 hidden items-center gap-1 sm:flex">
            {enlaces.map(({ a, texto, icono: Icono, fin, contador }) => (
              <NavLink
                key={a}
                to={a}
                end={fin}
                className={({ isActive }) =>
                  `flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-marca-50 text-marca-800'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <Icono className="size-4" />
                {texto}
                {contador && <Contador total={pendientes} />}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-3">
            {usuario && (
              <div className="hidden items-center gap-3 md:flex">
                <div className="text-right leading-tight">
                  <p className="text-sm font-medium text-slate-900">
                    {usuario.nombre_completo}
                  </p>
                  <p className="text-xs text-slate-500">
                    {NOMBRES_ROL[usuario.rol]}
                  </p>
                </div>
                <div className="flex size-9 items-center justify-center rounded-full bg-marca-100 text-xs font-semibold text-marca-800 ring-1 ring-marca-200">
                  {iniciales(usuario.nombre_completo)}
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => void cerrarSesion()}
              title="Cerrar sesión"
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <IconoSalir className="size-4" />
              <span className="hidden sm:inline">Salir</span>
            </button>
          </div>
        </div>

        {/* Navegación en pantallas pequeñas. */}
        <nav className="flex gap-1 overflow-x-auto border-t border-slate-100 px-4 py-2 sm:hidden">
          {enlaces.map(({ a, texto, icono: Icono, fin, contador }) => (
            <NavLink
              key={a}
              to={a}
              end={fin}
              className={({ isActive }) =>
                `flex flex-1 shrink-0 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap ${
                  isActive ? 'bg-marca-50 text-marca-800' : 'text-slate-600'
                }`
              }
            >
              <Icono className="size-4" />
              {texto}
              {contador && <Contador total={pendientes} />}
            </NavLink>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 print:max-w-none print:p-0">
        <Outlet />
      </main>
    </div>
  )
}
