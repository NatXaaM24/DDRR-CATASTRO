import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { EncabezadoPagina, Tarjeta } from '../../components/ui'
import { listarAlertas } from '../alertas/api'
import { PanelAlertas } from '../alertas/PanelAlertas'
import { useSesion } from '../auth/useSesion'
import { ListaSolicitudes } from './ListaSolicitudes'
import { REFRESCO_MS } from './useContadorModificaciones'
import { NOMBRES_ESTADO_SOLICITUD, type EstadoSolicitud } from './types'

type Pestana = EstadoSolicitud | 'todas'

const PESTANAS: Pestana[] = ['pendiente', 'aprobada', 'rechazada', 'todas']

function nombrePestana(p: Pestana): string {
  return p === 'todas' ? 'Todas' : `${NOMBRES_ESTADO_SOLICITUD[p]}s`
}

// Avisos sin leer del funcionario: sus solicitudes aprobadas o rechazadas.
function AvisosFuncionario() {
  const avisos = useQuery({
    queryKey: ['alertas', 'lista', 'modificacion', 'propias'],
    queryFn: () =>
      listarAlertas({ tipo: 'modificacion', estado: 'nueva', tamano: 10 }),
    refetchInterval: REFRESCO_MS,
  })
  if (!avisos.data?.items.length) return null
  return (
    <Tarjeta className="mb-6 overflow-hidden ring-amber-200">
      <h2 className="border-b border-slate-200/80 px-6 py-3 text-base font-semibold text-slate-900">
        Novedades de tus solicitudes
      </h2>
      <PanelAlertas alertas={avisos.data.items} vacio="" />
    </Tarjeta>
  )
}

export function PaginaModificaciones() {
  const { usuario } = useSesion()
  const encargado = usuario?.rol === 'encargado'
  const [pestana, setPestana] = useState<Pestana>(
    encargado ? 'pendiente' : 'todas',
  )

  return (
    <>
      <EncabezadoPagina
        titulo={encargado ? 'Solicitudes de modificación' : 'Mis solicitudes'}
        descripcion={
          encargado
            ? 'Cambios a datos de DDRR y Catastro pedidos por el personal. Solo se aplican si los apruebas.'
            : 'Cambios que pediste a datos de DDRR y Catastro, y su estado.'
        }
      />

      {!encargado && <AvisosFuncionario />}

      <Tarjeta className="overflow-hidden">
        <div
          role="tablist"
          aria-label="Estado de las solicitudes"
          className="flex gap-1 overflow-x-auto border-b border-slate-200/80 px-4 py-2"
        >
          {PESTANAS.map((p) => (
            <button
              key={p}
              type="button"
              role="tab"
              aria-selected={pestana === p}
              onClick={() => setPestana(p)}
              className={`rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
                pestana === p
                  ? 'bg-marca-50 text-marca-800'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {nombrePestana(p)}
            </button>
          ))}
        </div>
        <ListaSolicitudes
          key={pestana}
          estado={pestana === 'todas' ? undefined : pestana}
          puedeResolver={encargado}
          vacio={
            encargado
              ? 'No hay solicitudes en este estado.'
              : 'Para pedir un cambio, abre el documento que lo respalda.'
          }
        />
      </Tarjeta>

      {!encargado && (
        <p className="mt-4 text-sm text-slate-500">
          Las solicitudes se crean desde el documento que respalda el cambio, en{' '}
          <Link
            to="/documentos"
            className="font-medium text-marca-700 hover:underline"
          >
            Documentos
          </Link>
          .
        </p>
      )}
    </>
  )
}
