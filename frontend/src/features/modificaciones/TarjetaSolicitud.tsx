import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { z } from 'zod'
import { IconoAlerta, IconoCheck } from '../../components/Iconos'
import { Aviso, Boton, ErrorCampo, Girador } from '../../components/ui'
import { clasesCampo } from '../../components/estilos'
import { ErrorApi } from '../../lib/api'
import { formatearDia, formatearHora } from '../../lib/fechas'
import { aprobarSolicitud, rechazarSolicitud } from './api'
import { esquemaRechazo } from './esquema'
import { InsigniaSolicitud } from './InsigniaSolicitud'
import { NOMBRES_IDENTIFICADOR, type Solicitud } from './types'
import { useInvalidarModificaciones } from './useInvalidarModificaciones'

type Modo = 'aprobar' | 'rechazar'

const esquemaAprobacion = z.object({
  observacion: z.string().trim().max(1000, 'Máximo 1000 caracteres.'),
})

function fecha(iso: string) {
  return (
    <>
      <span className="capitalize">{formatearDia(iso)}</span>,{' '}
      {formatearHora(iso)}
    </>
  )
}

// Decisión del encargado: la observación es opcional al aprobar y obligatoria al rechazar.
function Resolucion({
  solicitud,
  modo,
  onCancelar,
}: {
  solicitud: Solicitud
  modo: Modo
  onCancelar: () => void
}) {
  const invalidar = useInvalidarModificaciones()
  const aprobar = modo === 'aprobar'
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<{ observacion: string }>({
    resolver: zodResolver(aprobar ? esquemaAprobacion : esquemaRechazo),
    defaultValues: { observacion: '' },
  })

  const resolucion = useMutation({
    mutationFn: ({ observacion }: { observacion: string }) =>
      aprobar
        ? aprobarSolicitud(solicitud.id, observacion)
        : rechazarSolicitud(solicitud.id, observacion),
    onSuccess: invalidar,
    // Si otro encargado ya la resolvió o el dato cambió, se recarga la lista.
    onError: invalidar,
  })

  const id = `obs-${solicitud.id}`
  return (
    <form
      onSubmit={handleSubmit((datos) => resolucion.mutate(datos))}
      noValidate
      className="mt-4 space-y-3 rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200 ring-inset"
    >
      <label htmlFor={id} className="block text-sm font-medium text-slate-700">
        {aprobar
          ? 'Observación (opcional)'
          : 'Motivo del rechazo (lo verá el funcionario)'}
      </label>
      <textarea
        id={id}
        rows={2}
        autoFocus
        aria-invalid={errors.observacion ? true : undefined}
        className={clasesCampo}
        {...register('observacion')}
      />
      <ErrorCampo mensaje={errors.observacion?.message} />
      {resolucion.isError && (
        <Aviso tipo="error">
          {resolucion.error instanceof ErrorApi
            ? resolucion.error.message
            : 'No se pudo resolver la solicitud.'}
        </Aviso>
      )}
      <div className="flex flex-wrap gap-2">
        <Boton type="submit" disabled={resolucion.isPending}>
          {resolucion.isPending && <Girador className="size-4" />}
          {aprobar ? 'Aprobar y aplicar el cambio' : 'Rechazar solicitud'}
        </Boton>
        <Boton variante="secundario" onClick={onCancelar}>
          Cancelar
        </Boton>
      </div>
    </form>
  )
}

export function TarjetaSolicitud({
  solicitud,
  puedeResolver,
}: {
  solicitud: Solicitud
  puedeResolver: boolean
}) {
  const [modo, setModo] = useState<Modo | null>(null)
  const s = solicitud

  return (
    <li className="px-6 py-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium text-slate-900">
            {s.campo_etiqueta}{' '}
            <span className="font-normal text-slate-500">
              · {NOMBRES_IDENTIFICADOR[s.objetivo]} {s.identificador}
            </span>
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {s.solicitante_nombre} · {fecha(s.created_at)} ·{' '}
            <Link
              to={`/documentos/${s.documento_id}`}
              className="font-medium text-marca-700 hover:underline"
            >
              {s.documento_nombre}
            </Link>
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {s.afecta_ddrr && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200 ring-inset">
              <IconoAlerta className="size-3.5" />
              Afecta DDRR
            </span>
          )}
          <InsigniaSolicitud estado={s.estado} />
        </div>
      </div>

      <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
        <div className="rounded-lg bg-slate-50 px-3.5 py-2.5 ring-1 ring-slate-200 ring-inset">
          <dt className="text-xs text-slate-500">Valor registrado</dt>
          <dd className="mt-0.5 font-medium break-words text-slate-900">
            {s.valor_actual}
          </dd>
        </div>
        <div className="rounded-lg bg-marca-50 px-3.5 py-2.5 ring-1 ring-marca-200 ring-inset">
          <dt className="text-xs text-marca-700">Valor propuesto</dt>
          <dd className="mt-0.5 font-medium break-words text-marca-900">
            {s.valor_propuesto}
          </dd>
        </div>
      </dl>

      <p className="mt-3 text-sm text-slate-600">
        <span className="font-medium text-slate-700">Motivo:</span> {s.motivo}
      </p>

      {s.estado !== 'pendiente' && (
        <p className="mt-2 text-xs text-slate-500">
          {s.estado === 'aprobada' ? 'Aprobada' : 'Rechazada'} por{' '}
          {s.resuelta_por_nombre ?? '—'}
          {s.resuelta_en && <> · {fecha(s.resuelta_en)}</>}
          {s.observacion && (
            <span className="mt-1 block text-sm text-slate-600">
              <span className="font-medium text-slate-700">Observación:</span>{' '}
              {s.observacion}
            </span>
          )}
        </p>
      )}

      {puedeResolver && s.estado === 'pendiente' && (
        <>
          {modo === null ? (
            <div className="mt-4 flex flex-wrap gap-2">
              <Boton onClick={() => setModo('aprobar')}>
                <IconoCheck className="size-4" />
                Aprobar
              </Boton>
              <Boton variante="secundario" onClick={() => setModo('rechazar')}>
                Rechazar
              </Boton>
            </div>
          ) : (
            <Resolucion
              key={modo}
              solicitud={s}
              modo={modo}
              onCancelar={() => setModo(null)}
            />
          )}
        </>
      )}
    </li>
  )
}
