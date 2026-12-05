import { Link } from 'react-router'
import { IconoCampana } from '../../components/Iconos'
import { clasesBoton } from '../../components/estilos'

// Aviso destacado: hay solicitudes de cambio esperando la decisión del encargado.
export function AvisoModificaciones({ total }: { total: number | undefined }) {
  if (!total) return null
  const una = total === 1
  return (
    <div
      role="status"
      className="mb-6 flex flex-col gap-4 rounded-2xl bg-amber-50 px-5 py-4 ring-1 ring-amber-200 sm:flex-row sm:items-center"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 ring-1 ring-amber-200">
        <IconoCampana className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-amber-900">
          {una
            ? 'Tienes 1 solicitud de cambio por revisar'
            : `Tienes ${total} solicitudes de cambio por revisar`}
        </p>
        <p className="mt-0.5 text-sm text-amber-800">
          El personal pidió corregir datos de DDRR o Catastro. No se aplican
          hasta que los apruebes.
        </p>
      </div>
      <Link to="/modificaciones" className={clasesBoton('primario')}>
        Revisar {una ? 'solicitud' : 'solicitudes'}
      </Link>
    </div>
  )
}
