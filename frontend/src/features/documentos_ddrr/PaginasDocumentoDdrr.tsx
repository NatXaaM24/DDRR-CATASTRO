import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import {
  IconoBuscar,
  IconoEditar,
  IconoFormulario,
  IconoIzquierda,
  IconoMas,
} from '../../components/Iconos'
import { Paginador } from '../../components/Paginador'
import {
  Aviso,
  EncabezadoPagina,
  EstadoVacio,
  Girador,
  Tarjeta,
} from '../../components/ui'
import { clasesBoton, clasesCampo } from '../../components/estilos'
import { ErrorApi } from '../../lib/api'
import { formatearDia, formatearHora } from '../../lib/fechas'
import { useSesion } from '../auth/useSesion'
import {
  TAMANO_PAGINA,
  listarDocumentosDdrr,
  obtenerDocumentoDdrr,
} from './api'
import { BarraExportar } from './BarraExportar'
import { FormularioDocumentoDdrr } from './FormularioDocumentoDdrr'
import { HojaDocumentoDdrr } from './HojaDocumentoDdrr'

function Cargando({ texto }: { texto: string }) {
  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2.5 py-16 text-sm text-slate-500"
    >
      <Girador className="size-4 text-marca-600" />
      {texto}
    </div>
  )
}

function Volver({ a, texto }: { a: string; texto: string }) {
  return (
    <Link
      to={a}
      className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition-colors hover:text-marca-700 print:hidden"
    >
      <IconoIzquierda className="size-4" />
      {texto}
    </Link>
  )
}

function useDocumento(id: string) {
  return useQuery({
    queryKey: ['documentos-ddrr', 'detalle', id],
    queryFn: () => obtenerDocumentoDdrr(id),
  })
}

function ConDocumento({
  id,
  children,
}: {
  id: string
  children: (
    documento: NonNullable<ReturnType<typeof useDocumento>['data']>,
  ) => ReactNode
}) {
  const consulta = useDocumento(id)
  if (consulta.isPending) return <Cargando texto="Cargando documento…" />
  if (consulta.isError)
    return (
      <Aviso tipo="error">
        {consulta.error instanceof ErrorApi
          ? consulta.error.message
          : 'No se pudo cargar el documento.'}
      </Aviso>
    )
  return <>{children(consulta.data)}</>
}

// ---------- Lista ----------

export function PaginaDocumentosDdrr() {
  const { usuario } = useSesion()
  const [pagina, setPagina] = useState(1)
  const [buscar, setBuscar] = useState('')
  const termino = buscar.trim()

  const consulta = useQuery({
    queryKey: ['documentos-ddrr', 'lista', pagina, termino],
    queryFn: () => listarDocumentosDdrr(pagina, termino || undefined),
    placeholderData: keepPreviousData,
  })

  return (
    <>
      <EncabezadoPagina
        titulo="Registro DDRR"
        descripcion="Formularios de registro de inmuebles en Derechos Reales."
        acciones={
          usuario?.rol === 'encargado' && (
            <Link to="/registro-ddrr/nuevo" className={clasesBoton('primario')}>
              <IconoMas className="size-4" />
              Nuevo documento
            </Link>
          )
        }
      />

      <Tarjeta className="overflow-hidden">
        <div className="border-b border-slate-200/80 px-6 py-4">
          <label htmlFor="buscar-ddrr" className="sr-only">
            Buscar
          </label>
          <div className="relative max-w-md">
            <IconoBuscar className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
            <input
              id="buscar-ddrr"
              type="search"
              value={buscar}
              onChange={(e) => {
                setBuscar(e.target.value)
                setPagina(1)
              }}
              placeholder="Documento, trámite, matrícula o denominación"
              className={`${clasesCampo} pl-9`}
            />
          </div>
        </div>

        {consulta.isPending && <Cargando texto="Cargando documentos…" />}
        {consulta.isError && (
          <div className="p-6">
            <Aviso tipo="error">
              {consulta.error instanceof ErrorApi
                ? consulta.error.message
                : 'No se pudieron cargar los documentos.'}
            </Aviso>
          </div>
        )}
        {consulta.data?.items.length === 0 && (
          <EstadoVacio
            icono={IconoFormulario}
            titulo="Sin documentos"
            descripcion={
              termino
                ? 'Ningún documento coincide con la búsqueda.'
                : 'Aquí aparecerán los documentos DDRR registrados.'
            }
          />
        )}
        {consulta.data && consulta.data.items.length > 0 && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50/80 text-xs font-medium tracking-wide text-slate-500 uppercase">
                  <tr>
                    <th className="px-6 py-3 font-medium">Documento</th>
                    <th className="px-3 py-3 font-medium">Trámite</th>
                    <th className="px-3 py-3 font-medium">Matrícula</th>
                    <th className="px-3 py-3 font-medium">Denominación</th>
                    <th className="px-6 py-3 font-medium">Registrado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {consulta.data.items.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-50/60">
                      <td className="px-6 py-3 font-medium whitespace-nowrap">
                        <Link
                          to={`/registro-ddrr/${d.id}`}
                          className="text-marca-700 hover:underline"
                        >
                          {d.numero_documento}
                        </Link>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-slate-700">
                        {d.numero_tramite}
                      </td>
                      <td className="px-3 py-3 font-mono text-xs whitespace-nowrap text-slate-700">
                        {d.matricula}
                      </td>
                      <td className="px-3 py-3 text-slate-700">
                        {d.denominacion}
                      </td>
                      <td className="px-6 py-3 whitespace-nowrap text-slate-600">
                        <span className="capitalize">
                          {formatearDia(d.fecha_registro)}
                        </span>
                        , {formatearHora(d.fecha_registro)}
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

// ---------- Ver (ambos roles): imprimir, exportar y compartir ----------

export function PaginaDocumentoDdrr() {
  const { id = '' } = useParams()
  const { usuario } = useSesion()
  return (
    <>
      <Volver a="/registro-ddrr" texto="Registro DDRR" />
      <ConDocumento id={id}>
        {(documento) => (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3 print:hidden">
              <BarraExportar documento={documento} />
              {usuario?.rol === 'encargado' && (
                <Link
                  to={`/registro-ddrr/${documento.id}/editar`}
                  className={clasesBoton('primario')}
                >
                  <IconoEditar className="size-4" />
                  Editar
                </Link>
              )}
            </div>
            <HojaDocumentoDdrr documento={documento} />
          </>
        )}
      </ConDocumento>
    </>
  )
}

// ---------- Registrar y editar (solo encargado) ----------

export function PaginaNuevoDocumentoDdrr() {
  return (
    <>
      <Volver a="/registro-ddrr" texto="Registro DDRR" />
      <EncabezadoPagina
        titulo="Nuevo documento DDRR"
        descripcion="La matrícula debe estar inscrita en DDRR. La fecha de registro la pone el sistema."
      />
      <FormularioDocumentoDdrr />
    </>
  )
}

export function PaginaEditarDocumentoDdrr() {
  const { id = '' } = useParams()
  return (
    <>
      <Volver a={`/registro-ddrr/${id}`} texto="Documento" />
      <EncabezadoPagina titulo="Editar documento DDRR" />
      <ConDocumento id={id}>
        {(documento) => <FormularioDocumentoDdrr documento={documento} />}
      </ConDocumento>
    </>
  )
}
