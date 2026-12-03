import { IconoUsuarios } from '../../components/Iconos'
import { EstadoVacio, Insignia } from '../../components/ui'
import { haceCuanto } from '../../lib/fechas'
import { NOMBRES_ROL, type Conectado } from '../funcionarios/types'

export function PanelConectados({ conectados }: { conectados: Conectado[] }) {
  if (conectados.length === 0) {
    return (
      <EstadoVacio
        icono={IconoUsuarios}
        titulo="Nadie conectado"
        descripcion="Aquí verás al personal con una sesión abierta."
      />
    )
  }
  return (
    <ul className="divide-y divide-slate-100">
      {conectados.map((c) => (
        <li key={c.id} className="flex items-center gap-3 px-6 py-3">
          <span className="relative flex size-2.5 shrink-0">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60" />
            <span className="relative inline-flex size-2.5 rounded-full bg-emerald-500" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-slate-900">
              {c.nombre_completo}
            </p>
            <p className="text-xs text-slate-500">
              @{c.username} · activo {haceCuanto(c.ultima_actividad)}
            </p>
          </div>
          <Insignia tono={c.rol === 'encargado' ? 'marca' : 'neutro'}>
            {NOMBRES_ROL[c.rol]}
          </Insignia>
        </li>
      ))}
    </ul>
  )
}
