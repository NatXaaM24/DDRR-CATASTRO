import { Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { NOMBRES_ESTADO_ALERTA, type ResumenAlertas } from '../alertas/types'
import { COLOR_LEIDA, COLOR_NUEVA } from './colores'

const COLORES = { nueva: COLOR_NUEVA, leida: COLOR_LEIDA }

export function GraficoAlertasEstado({ resumen }: { resumen: ResumenAlertas }) {
  const datos = resumen.por_estado.map((c) => ({
    nombre: NOMBRES_ESTADO_ALERTA[c.estado],
    total: c.total,
    fill: COLORES[c.estado],
  }))

  if (resumen.total === 0) {
    return (
      <p className="flex h-48 items-center justify-center text-sm text-slate-500">
        Todavía no hay alertas.
      </p>
    )
  }

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div
        className="relative h-48 w-48 shrink-0"
        role="img"
        aria-label={datos.map((d) => `${d.nombre}: ${d.total}`).join(', ')}
      >
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={datos}
              dataKey="total"
              nameKey="nombre"
              innerRadius="62%"
              outerRadius="100%"
              paddingAngle={2}
              stroke="none"
              isAnimationActive={false}
            />
            <Tooltip />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-semibold text-slate-900 tabular-nums">
            {resumen.total}
          </span>
          <span className="text-xs text-slate-500">alertas</span>
        </div>
      </div>
      <ul className="w-full space-y-2.5 text-sm">
        {datos.map((d) => (
          <li key={d.nombre} className="flex items-center gap-2.5">
            <span
              className="size-2.5 rounded-sm"
              style={{ backgroundColor: d.fill }}
            />
            <span className="flex-1 text-slate-600">{d.nombre}</span>
            <span className="font-medium text-slate-900 tabular-nums">
              {d.total}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
