import type { ComponentType, SVGProps } from 'react'
import { Tarjeta } from '../../components/ui'

interface Props {
  titulo: string
  valor: number | undefined
  detalle?: string
  icono: ComponentType<SVGProps<SVGSVGElement>>
  destacado?: boolean
}

export function Indicador({
  titulo,
  valor,
  detalle,
  icono: Icono,
  destacado,
}: Props) {
  return (
    <Tarjeta className="p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-slate-500">{titulo}</p>
        <span
          className={`flex size-9 items-center justify-center rounded-lg ring-1 ${
            destacado
              ? 'bg-amber-50 text-amber-700 ring-amber-200'
              : 'bg-marca-50 text-marca-700 ring-marca-100'
          }`}
        >
          <Icono className="size-[18px]" />
        </span>
      </div>
      <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
        {valor ?? '—'}
      </p>
      {detalle && <p className="mt-1 text-xs text-slate-500">{detalle}</p>}
    </Tarjeta>
  )
}
