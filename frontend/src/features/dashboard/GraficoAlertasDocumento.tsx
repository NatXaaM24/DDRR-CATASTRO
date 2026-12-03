import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { ResumenDocumento } from '../alertas/types'
import { COLOR_LEIDA, COLOR_NUEVA, COLOR_REJILLA, COLOR_TEXTO } from './colores'

function recortar(nombre: string, maximo = 22): string {
  return nombre.length > maximo ? `${nombre.slice(0, maximo - 1)}…` : nombre
}

export function GraficoAlertasDocumento({
  filas,
}: {
  filas: ResumenDocumento[]
}) {
  if (filas.length === 0) {
    return (
      <p className="flex h-48 items-center justify-center text-sm text-slate-500">
        Ningún documento tiene alertas.
      </p>
    )
  }

  const datos = filas.map((f) => ({
    nombre: recortar(f.nombre_original),
    completo: f.nombre_original,
    Nuevas: f.nuevas,
    Leídas: f.total - f.nuevas,
  }))

  return (
    <div
      style={{ height: Math.max(180, datos.length * 40 + 60) }}
      role="img"
      aria-label={filas
        .map((f) => `${f.nombre_original}: ${f.nuevas} nuevas de ${f.total}`)
        .join('; ')}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={datos}
          layout="vertical"
          margin={{ top: 0, right: 12, bottom: 0, left: 0 }}
          barCategoryGap={10}
        >
          <CartesianGrid horizontal={false} stroke={COLOR_REJILLA} />
          <XAxis
            type="number"
            allowDecimals={false}
            tick={{ fontSize: 12, fill: COLOR_TEXTO }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="nombre"
            width={150}
            tick={{ fontSize: 12, fill: COLOR_TEXTO }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip cursor={{ fill: '#f1f5f9' }} />
          <Legend
            iconType="square"
            iconSize={10}
            wrapperStyle={{ fontSize: 12 }}
          />
          <Bar
            dataKey="Nuevas"
            stackId="a"
            fill={COLOR_NUEVA}
            isAnimationActive={false}
          />
          <Bar
            dataKey="Leídas"
            stackId="a"
            fill={COLOR_LEIDA}
            radius={[0, 4, 4, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
