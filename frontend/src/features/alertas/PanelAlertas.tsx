import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { IconoBandeja, IconoCheck } from '../../components/Iconos'
import { Aviso, Boton, EstadoVacio } from '../../components/ui'
import { ErrorApi } from '../../lib/api'
import { formatearDia, formatearHora } from '../../lib/fechas'
import { marcarLeida } from './api'
import type { Alerta } from './types'

interface Props {
  alertas: Alerta[]
  vacio: string
}

// Las discrepancias comparan documento y referencia (R-IA-10); los avisos de
// modificación, el valor registrado y el propuesto.
const ETIQUETAS = {
  discrepancia: ['Documento', 'Referencia'],
  modificacion: ['Actual', 'Propuesto'],
} as const

// Lista de alertas nuevas con su campo, valores encontrados y motivo.
export function PanelAlertas({ alertas, vacio }: Props) {
  const queryClient = useQueryClient()
  const lectura = useMutation({
    mutationFn: marcarLeida,
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: ['alertas'] }),
  })

  if (alertas.length === 0) {
    return (
      <EstadoVacio
        icono={IconoBandeja}
        titulo="Sin pendientes"
        descripcion={vacio}
      />
    )
  }

  return (
    <>
      {lectura.isError && (
        <div className="px-6 pt-4">
          <Aviso tipo="error">
            {lectura.error instanceof ErrorApi
              ? lectura.error.message
              : 'No se pudo marcar la alerta.'}
          </Aviso>
        </div>
      )}
      <ul className="divide-y divide-slate-100">
        {alertas.map((a) => (
          <li key={a.id} className="flex items-start gap-3 px-6 py-3.5">
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-medium text-slate-900">
                {a.campo.replaceAll('_', ' ')}
              </p>
              <p className="mt-0.5 text-slate-600">{a.motivo}</p>
              {(a.valor_documento || a.valor_referencia) && (
                <p className="mt-1 text-xs text-slate-500">
                  {ETIQUETAS[a.tipo][0]}:{' '}
                  <strong>{a.valor_documento ?? '—'}</strong> ·{' '}
                  {ETIQUETAS[a.tipo][1]}:{' '}
                  <strong>{a.valor_referencia ?? '—'}</strong>
                </p>
              )}
              <p className="mt-1 text-xs text-slate-400">
                <span className="capitalize">{formatearDia(a.created_at)}</span>
                , {formatearHora(a.created_at)} ·{' '}
                {a.tipo === 'modificacion' ? (
                  <Link
                    to="/modificaciones"
                    className="font-medium text-marca-700 hover:underline"
                  >
                    Ver solicitudes
                  </Link>
                ) : (
                  <Link
                    to={`/documentos/${a.documento_id}`}
                    className="font-medium text-marca-700 hover:underline"
                  >
                    Ver documento
                  </Link>
                )}
              </p>
            </div>
            <Boton
              variante="fantasma"
              className="shrink-0 px-2.5 py-1.5"
              onClick={() => lectura.mutate(a.id)}
              disabled={lectura.isPending}
              title="Marcar como leída"
              aria-label={`Marcar como leída: ${a.campo}`}
            >
              <IconoCheck className="size-4" />
            </Boton>
          </li>
        ))}
      </ul>
    </>
  )
}
