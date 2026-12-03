import { IconoDerecha, IconoIzquierda } from './Iconos'
import { Boton } from './ui'

interface Props {
  pagina: number
  tamano: number
  total: number
  onCambiar: (pagina: number) => void
}

// Pie de tabla con el rango mostrado y los botones de página.
export function Paginador({ pagina, tamano, total, onCambiar }: Props) {
  const totalPaginas = Math.max(1, Math.ceil(total / tamano))
  const desde = total === 0 ? 0 : (pagina - 1) * tamano + 1
  const hasta = Math.min(pagina * tamano, total)

  return (
    <div className="flex items-center justify-between border-t border-slate-200/80 px-6 py-3.5 text-sm">
      <span className="text-slate-500">
        <span className="font-medium text-slate-900 tabular-nums">
          {desde}–{hasta}
        </span>{' '}
        de <span className="tabular-nums">{total}</span>
      </span>
      <div className="flex gap-2">
        <Boton
          variante="secundario"
          className="px-2.5 py-1.5"
          onClick={() => onCambiar(pagina - 1)}
          disabled={pagina <= 1}
          aria-label="Página anterior"
        >
          <IconoIzquierda className="size-4" />
        </Boton>
        <Boton
          variante="secundario"
          className="px-2.5 py-1.5"
          onClick={() => onCambiar(pagina + 1)}
          disabled={pagina >= totalPaginas}
          aria-label="Página siguiente"
        >
          <IconoDerecha className="size-4" />
        </Boton>
      </div>
    </div>
  )
}
