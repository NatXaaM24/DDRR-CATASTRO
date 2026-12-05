import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { IconoBandeja } from '../../components/Iconos'
import { Paginador } from '../../components/Paginador'
import { Aviso, EstadoVacio, Girador } from '../../components/ui'
import { ErrorApi } from '../../lib/api'
import { TAMANO_PAGINA, listarSolicitudes } from './api'
import { REFRESCO_MS } from './useContadorModificaciones'
import { TarjetaSolicitud } from './TarjetaSolicitud'
import type { EstadoSolicitud } from './types'

export function ListaSolicitudes({
  estado,
  documentoId,
  puedeResolver,
  vacio,
}: {
  estado?: EstadoSolicitud
  documentoId?: string
  puedeResolver: boolean
  vacio: string
}) {
  const [pagina, setPagina] = useState(1)
  const consulta = useQuery({
    queryKey: [
      'modificaciones',
      'lista',
      estado ?? 'todas',
      documentoId,
      pagina,
    ],
    queryFn: () =>
      listarSolicitudes({ estado, documento_id: documentoId, pagina }),
    placeholderData: keepPreviousData,
    refetchInterval: REFRESCO_MS,
  })

  if (consulta.isPending)
    return (
      <div
        role="status"
        className="flex items-center justify-center gap-2.5 py-14 text-sm text-slate-500"
      >
        <Girador className="size-4 text-marca-600" />
        Cargando solicitudes…
      </div>
    )

  if (consulta.isError)
    return (
      <div className="p-6">
        <Aviso tipo="error">
          {consulta.error instanceof ErrorApi
            ? consulta.error.message
            : 'No se pudieron cargar las solicitudes.'}
        </Aviso>
      </div>
    )

  if (consulta.data.items.length === 0)
    return (
      <EstadoVacio
        icono={IconoBandeja}
        titulo="Sin solicitudes"
        descripcion={vacio}
      />
    )

  return (
    <>
      <ul className="divide-y divide-slate-100">
        {consulta.data.items.map((s) => (
          <TarjetaSolicitud
            key={s.id}
            solicitud={s}
            puedeResolver={puedeResolver}
          />
        ))}
      </ul>
      {consulta.data.total > TAMANO_PAGINA && (
        <Paginador
          pagina={pagina}
          tamano={TAMANO_PAGINA}
          total={consulta.data.total}
          onCambiar={setPagina}
        />
      )}
    </>
  )
}
