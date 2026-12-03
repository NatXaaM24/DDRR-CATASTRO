import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useState } from 'react'
import {
  IconoBuscar,
  IconoPapelera,
  IconoUsuarios,
} from '../../components/Iconos'
import { Paginador } from '../../components/Paginador'
import {
  Aviso,
  Boton,
  EncabezadoPagina,
  EstadoVacio,
  Girador,
  Insignia,
  Tarjeta,
} from '../../components/ui'
import { clasesCampo } from '../../components/estilos'
import { ErrorApi } from '../../lib/api'
import { formatearDia } from '../../lib/fechas'
import { useSesion } from '../auth/useSesion'
import { TAMANO_PAGINA, eliminarFuncionario, listarFuncionarios } from './api'
import { FormularioFuncionario } from './FormularioFuncionario'
import { NOMBRES_ROL, type Funcionario } from './types'

function mensaje(error: unknown, defecto: string): string {
  return error instanceof ErrorApi ? error.message : defecto
}

export function PaginaFuncionarios() {
  const { usuario } = useSesion()
  const queryClient = useQueryClient()
  const [pagina, setPagina] = useState(1)
  const [buscar, setBuscar] = useState('')
  const [verEliminados, setVerEliminados] = useState(false)
  const [porEliminar, setPorEliminar] = useState<Funcionario | null>(null)

  const consulta = useQuery({
    queryKey: ['funcionarios', pagina, buscar.trim(), verEliminados],
    queryFn: () =>
      listarFuncionarios({
        pagina,
        buscar: buscar.trim() || undefined,
        activo: verEliminados ? undefined : true,
      }),
    placeholderData: keepPreviousData,
  })

  const eliminacion = useMutation({
    mutationFn: (id: string) => eliminarFuncionario(id),
    onSuccess: () => {
      setPorEliminar(null)
      void queryClient.invalidateQueries({ queryKey: ['funcionarios'] })
      void queryClient.invalidateQueries({ queryKey: ['conectados'] })
      void queryClient.invalidateQueries({ queryKey: ['bitacora'] })
    },
  })

  const cambiarFiltro = (accion: () => void) => {
    accion()
    setPagina(1)
  }

  return (
    <>
      <EncabezadoPagina
        titulo="Funcionarios"
        descripcion="Crea cuentas para el personal y elimina las que ya no deben tener acceso."
      />

      <div className="grid items-start gap-6 lg:grid-cols-[22rem_1fr]">
        <FormularioFuncionario />

        <Tarjeta className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-200/80 px-6 py-4 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <IconoBuscar className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={buscar}
                onChange={(e) => cambiarFiltro(() => setBuscar(e.target.value))}
                placeholder="Buscar por nombre o usuario"
                aria-label="Buscar funcionarios"
                maxLength={100}
                className={`${clasesCampo} pl-9`}
              />
            </div>
            <label className="flex items-center gap-2 text-sm whitespace-nowrap text-slate-600">
              <input
                type="checkbox"
                checked={verEliminados}
                onChange={(e) =>
                  cambiarFiltro(() => setVerEliminados(e.target.checked))
                }
                className="size-4 rounded border-slate-300 text-marca-700 focus:ring-marca-600"
              />
              Ver eliminados
            </label>
          </div>

          {eliminacion.isError && (
            <div className="px-6 pt-4">
              <Aviso tipo="error">
                {mensaje(eliminacion.error, 'No se pudo eliminar al usuario.')}
              </Aviso>
            </div>
          )}

          {consulta.isPending && (
            <div
              role="status"
              className="flex items-center justify-center gap-2.5 py-16 text-sm text-slate-500"
            >
              <Girador className="size-4 text-marca-600" />
              Cargando funcionarios…
            </div>
          )}

          {consulta.isError && (
            <div className="p-6">
              <Aviso tipo="error">
                {mensaje(
                  consulta.error,
                  'No se pudieron cargar los funcionarios.',
                )}
              </Aviso>
            </div>
          )}

          {consulta.data && consulta.data.items.length === 0 && (
            <EstadoVacio
              icono={IconoUsuarios}
              titulo="Sin resultados"
              descripcion="No hay usuarios que coincidan con la búsqueda."
            />
          )}

          {consulta.data && consulta.data.items.length > 0 && (
            <>
              <ul className="divide-y divide-slate-100">
                {consulta.data.items.map((f) => {
                  const esYo = f.id === usuario?.id
                  const confirmando = porEliminar?.id === f.id
                  return (
                    <li key={f.id} className="px-6 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-slate-900">
                            {f.nombre_completo}
                            {esYo && (
                              <span className="ml-1.5 text-xs font-normal text-slate-500">
                                (tú)
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-slate-500">
                            @{f.username} · desde {formatearDia(f.created_at)}
                          </p>
                        </div>
                        <Insignia
                          tono={f.rol === 'encargado' ? 'marca' : 'neutro'}
                        >
                          {NOMBRES_ROL[f.rol]}
                        </Insignia>
                        {!f.activo && (
                          <Insignia tono="rojo">Eliminado</Insignia>
                        )}
                        {f.activo && !esYo && !confirmando && (
                          <Boton
                            variante="fantasma"
                            className="px-2.5 py-1.5 text-red-700 hover:bg-red-50 hover:text-red-800"
                            onClick={() => {
                              eliminacion.reset()
                              setPorEliminar(f)
                            }}
                            aria-label={`Eliminar a ${f.nombre_completo}`}
                          >
                            <IconoPapelera className="size-4" />
                          </Boton>
                        )}
                      </div>

                      {confirmando && (
                        <div
                          role="alertdialog"
                          aria-label={`Confirmar eliminación de ${f.nombre_completo}`}
                          className="mt-3 flex flex-col gap-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-900 ring-1 ring-red-200 ring-inset sm:flex-row sm:items-center"
                        >
                          <p className="flex-1">
                            ¿Eliminar a <strong>{f.nombre_completo}</strong>? No
                            podrá iniciar sesión. Su historial se conserva.
                          </p>
                          <div className="flex gap-2">
                            <Boton
                              variante="secundario"
                              className="px-3 py-1.5"
                              onClick={() => setPorEliminar(null)}
                              disabled={eliminacion.isPending}
                            >
                              Cancelar
                            </Boton>
                            <Boton
                              className="bg-red-700 px-3 py-1.5 hover:bg-red-800"
                              onClick={() => eliminacion.mutate(f.id)}
                              disabled={eliminacion.isPending}
                            >
                              {eliminacion.isPending && (
                                <Girador className="size-4" />
                              )}
                              Eliminar
                            </Boton>
                          </div>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
              <Paginador
                pagina={pagina}
                tamano={TAMANO_PAGINA}
                total={consulta.data.total}
                onCambiar={setPagina}
              />
            </>
          )}
        </Tarjeta>
      </div>
    </>
  )
}
