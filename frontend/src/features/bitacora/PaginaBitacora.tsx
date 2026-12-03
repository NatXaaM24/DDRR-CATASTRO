import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { IconoLibro } from '../../components/Iconos'
import { Paginador } from '../../components/Paginador'
import {
  Aviso,
  Boton,
  EncabezadoPagina,
  EstadoVacio,
  Etiqueta,
  Girador,
  Tarjeta,
} from '../../components/ui'
import { clasesCampo } from '../../components/estilos'
import { ErrorApi } from '../../lib/api'
import { formatearDia, formatearHora, limiteDelDia } from '../../lib/fechas'
import { listarFuncionarios } from '../funcionarios/api'
import { TAMANO_PAGINA, listarBitacora } from './api'
import { NOMBRES_ACCION, nombreAccion } from './types'

interface Filtros {
  accion: string
  usuario_id: string
  desde: string
  hasta: string
}

const SIN_FILTROS: Filtros = {
  accion: '',
  usuario_id: '',
  desde: '',
  hasta: '',
}

export function PaginaBitacora() {
  const [pagina, setPagina] = useState(1)
  const [filtros, setFiltros] = useState<Filtros>(SIN_FILTROS)

  const consulta = useQuery({
    queryKey: ['bitacora', pagina, filtros],
    queryFn: () =>
      listarBitacora(pagina, {
        accion: filtros.accion || undefined,
        usuario_id: filtros.usuario_id || undefined,
        desde: limiteDelDia(filtros.desde, 'inicio'),
        hasta: limiteDelDia(filtros.hasta, 'fin'),
      }),
    placeholderData: keepPreviousData,
  })

  // Para mostrar nombres en lugar de ids (incluye a los eliminados).
  const usuarios = useQuery({
    queryKey: ['funcionarios', 'todos'],
    queryFn: () => listarFuncionarios({ pagina: 1, tamano: 100 }),
    staleTime: 60_000,
  })
  const nombres = new Map(
    (usuarios.data?.items ?? []).map((u) => [u.id, u.nombre_completo]),
  )

  const cambiar = (campo: keyof Filtros, valor: string) => {
    setFiltros((f) => ({ ...f, [campo]: valor }))
    setPagina(1)
  }

  const hayFiltros = Object.values(filtros).some(Boolean)

  return (
    <>
      <EncabezadoPagina
        titulo="Registros"
        descripcion="Acciones importantes del sistema, con el día y la hora en que ocurrieron."
      />

      <Tarjeta className="overflow-hidden">
        <div className="grid gap-4 border-b border-slate-200/80 px-6 py-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto_auto_auto] lg:items-end">
          <div>
            <Etiqueta htmlFor="filtro-accion">Acción</Etiqueta>
            <select
              id="filtro-accion"
              value={filtros.accion}
              onChange={(e) => cambiar('accion', e.target.value)}
              className={clasesCampo}
            >
              <option value="">Todas</option>
              {Object.entries(NOMBRES_ACCION).map(([clave, nombre]) => (
                <option key={clave} value={clave}>
                  {nombre}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Etiqueta htmlFor="filtro-usuario">Usuario</Etiqueta>
            <select
              id="filtro-usuario"
              value={filtros.usuario_id}
              onChange={(e) => cambiar('usuario_id', e.target.value)}
              className={clasesCampo}
            >
              <option value="">Todos</option>
              {(usuarios.data?.items ?? []).map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nombre_completo}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Etiqueta htmlFor="filtro-desde">Desde</Etiqueta>
            <input
              id="filtro-desde"
              type="date"
              value={filtros.desde}
              max={filtros.hasta || undefined}
              onChange={(e) => cambiar('desde', e.target.value)}
              className={clasesCampo}
            />
          </div>
          <div>
            <Etiqueta htmlFor="filtro-hasta">Hasta</Etiqueta>
            <input
              id="filtro-hasta"
              type="date"
              value={filtros.hasta}
              min={filtros.desde || undefined}
              onChange={(e) => cambiar('hasta', e.target.value)}
              className={clasesCampo}
            />
          </div>
          <Boton
            variante="secundario"
            onClick={() => {
              setFiltros(SIN_FILTROS)
              setPagina(1)
            }}
            disabled={!hayFiltros}
          >
            Limpiar
          </Boton>
        </div>

        {consulta.isPending && (
          <div
            role="status"
            className="flex items-center justify-center gap-2.5 py-16 text-sm text-slate-500"
          >
            <Girador className="size-4 text-marca-600" />
            Cargando registros…
          </div>
        )}

        {consulta.isError && (
          <div className="p-6">
            <Aviso tipo="error">
              {consulta.error instanceof ErrorApi
                ? consulta.error.message
                : 'No se pudieron cargar los registros.'}
            </Aviso>
          </div>
        )}

        {consulta.data && consulta.data.items.length === 0 && (
          <EstadoVacio
            icono={IconoLibro}
            titulo="Sin registros"
            descripcion={
              hayFiltros
                ? 'Ningún registro coincide con los filtros.'
                : 'Aquí aparecerán las acciones del personal.'
            }
          />
        )}

        {consulta.data && consulta.data.items.length > 0 && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50/80 text-xs font-medium tracking-wide text-slate-500 uppercase">
                  <tr>
                    <th className="px-6 py-3 font-medium">Día</th>
                    <th className="px-3 py-3 font-medium">Hora</th>
                    <th className="px-3 py-3 font-medium">Acción</th>
                    <th className="px-6 py-3 font-medium">Usuario</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {consulta.data.items.map((r) => (
                    <tr key={r.id}>
                      <td className="px-6 py-3 whitespace-nowrap text-slate-700 capitalize">
                        {formatearDia(r.created_at)}
                      </td>
                      <td className="px-3 py-3 font-mono text-xs whitespace-nowrap text-slate-600 tabular-nums">
                        {formatearHora(r.created_at)}
                      </td>
                      <td className="px-3 py-3">
                        <span className="font-medium text-slate-900">
                          {nombreAccion(r.accion)}
                        </span>
                        <span className="ml-1.5 text-xs text-slate-500">
                          {r.entidad}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-slate-700">
                        {r.usuario_id
                          ? (nombres.get(r.usuario_id) ?? 'Usuario')
                          : 'Sistema'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Paginador
              pagina={pagina}
              tamano={TAMANO_PAGINA}
              total={consulta.data.total}
              onCambiar={setPagina}
            />
          </>
        )}
      </Tarjeta>
    </>
  )
}
