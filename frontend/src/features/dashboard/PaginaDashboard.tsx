import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import {
  IconoAlerta,
  IconoCampana,
  IconoDocumento,
  IconoFormulario,
  IconoUsuarios,
} from '../../components/Iconos'
import {
  Aviso,
  Boton,
  EncabezadoPagina,
  Girador,
  Tarjeta,
} from '../../components/ui'
import { clasesBoton } from '../../components/estilos'
import { ErrorApi } from '../../lib/api'
import {
  listarAlertas,
  marcarTodasLeidas,
  obtenerResumen,
  resumenPorDocumento,
} from '../alertas/api'
import { PanelAlertas } from '../alertas/PanelAlertas'
import { listarConectados } from '../funcionarios/api'
import { useContadorModificaciones } from '../modificaciones/useContadorModificaciones'
import { AvisoModificaciones } from './AvisoModificaciones'
import { GraficoAlertasDocumento } from './GraficoAlertasDocumento'
import { GraficoAlertasEstado } from './GraficoAlertasEstado'
import { Indicador } from './Indicador'
import { PanelConectados } from './PanelConectados'

// Sin WebSocket todavía (T-6.2), el panel se actualiza consultando cada 30 s.
const REFRESCO_MS = 30_000
const DOCUMENTOS_EN_GRAFICO = 8

function Seccion({
  titulo,
  acciones,
  cargando,
  error,
  children,
  className = '',
}: {
  titulo: string
  acciones?: ReactNode
  cargando: boolean
  error: unknown
  children: ReactNode
  className?: string
}) {
  return (
    <Tarjeta className={`overflow-hidden ${className}`}>
      <div className="flex min-h-14 items-center justify-between gap-3 border-b border-slate-200/80 px-6 py-3">
        <h2 className="text-base font-semibold text-slate-900">{titulo}</h2>
        {acciones}
      </div>
      {cargando ? (
        <div
          role="status"
          className="flex items-center justify-center gap-2.5 py-14 text-sm text-slate-500"
        >
          <Girador className="size-4 text-marca-600" />
          Cargando…
        </div>
      ) : error ? (
        <div className="p-6">
          <Aviso tipo="error">
            {error instanceof ErrorApi ? error.message : 'No se pudo cargar.'}
          </Aviso>
        </div>
      ) : (
        children
      )}
    </Tarjeta>
  )
}

export function PaginaDashboard() {
  const queryClient = useQueryClient()
  const opciones = { refetchInterval: REFRESCO_MS }

  const resumen = useQuery({
    queryKey: ['alertas', 'resumen'],
    queryFn: obtenerResumen,
    ...opciones,
  })
  const porDocumento = useQuery({
    queryKey: ['alertas', 'resumen', 'documentos'],
    queryFn: () => resumenPorDocumento(DOCUMENTOS_EN_GRAFICO),
    ...opciones,
  })
  const conectados = useQuery({
    queryKey: ['conectados'],
    queryFn: () => listarConectados(),
    ...opciones,
  })
  const modificaciones = useQuery({
    queryKey: ['alertas', 'lista', 'modificacion'],
    queryFn: () =>
      listarAlertas({
        tipo: 'modificacion',
        estado: 'nueva',
        para_encargados: true,
        tamano: 10,
      }),
    ...opciones,
  })
  const discrepancias = useQuery({
    queryKey: ['alertas', 'lista', 'discrepancia'],
    queryFn: () =>
      listarAlertas({ tipo: 'discrepancia', estado: 'nueva', tamano: 10 }),
    ...opciones,
  })

  const pendientes = useContadorModificaciones('encargado')

  const todasLeidas = useMutation({
    // Los avisos de modificación de cada funcionario no son del encargado.
    mutationFn: (tipo: 'modificacion' | 'discrepancia') =>
      marcarTodasLeidas(tipo, tipo === 'modificacion'),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: ['alertas'] }),
  })

  const nuevas = resumen.data?.por_estado.find(
    (c) => c.estado === 'nueva',
  )?.total
  const totalModificaciones = modificaciones.data?.total

  const botonTodas = (tipo: 'modificacion' | 'discrepancia', total?: number) =>
    total ? (
      <Boton
        variante="fantasma"
        className="px-2.5 py-1.5 text-xs"
        onClick={() => todasLeidas.mutate(tipo)}
        disabled={todasLeidas.isPending}
      >
        Marcar todas como leídas
      </Boton>
    ) : null

  return (
    <>
      <EncabezadoPagina
        titulo="Panel del encargado"
        descripcion="Alertas de revisión, personal conectado y solicitudes de modificación."
        acciones={
          <div className="flex items-center gap-3">
            {resumen.isFetching && (
              <Girador className="size-4 text-marca-600" />
            )}
            <Link to="/registro-ddrr/nuevo" className={clasesBoton('primario')}>
              <IconoFormulario className="size-4" />
              Formulario
            </Link>
          </div>
        }
      />

      <AvisoModificaciones total={pendientes} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Indicador
          titulo="Conectados ahora"
          valor={conectados.data?.total}
          detalle="Con sesión abierta"
          icono={IconoUsuarios}
        />
        <Indicador
          titulo="Alertas nuevas"
          valor={nuevas}
          detalle="Sin leer"
          icono={IconoAlerta}
          destacado={Boolean(nuevas)}
        />
        <Indicador
          titulo="Por aprobar"
          valor={pendientes}
          detalle="Solicitudes de cambio pendientes"
          icono={IconoCampana}
          destacado={Boolean(pendientes)}
        />
        <Indicador
          titulo="Documentos con alertas"
          valor={porDocumento.data?.total}
          detalle="Con al menos una alerta"
          icono={IconoDocumento}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Seccion
          titulo="Alertas por estado"
          cargando={resumen.isPending}
          error={resumen.error}
          className="lg:col-span-2"
        >
          <div className="p-6">
            {resumen.data && <GraficoAlertasEstado resumen={resumen.data} />}
          </div>
        </Seccion>
        <Seccion
          titulo="Alertas por documento"
          cargando={porDocumento.isPending}
          error={porDocumento.error}
          className="lg:col-span-3"
        >
          <div className="p-6">
            {porDocumento.data && (
              <GraficoAlertasDocumento filas={porDocumento.data.items} />
            )}
          </div>
        </Seccion>
      </div>

      {todasLeidas.isError && (
        <div className="mt-6">
          <Aviso tipo="error">
            {todasLeidas.error instanceof ErrorApi
              ? todasLeidas.error.message
              : 'No se pudieron marcar las alertas.'}
          </Aviso>
        </div>
      )}

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-3">
        <Seccion
          titulo="Notificaciones de modificación"
          acciones={botonTodas('modificacion', totalModificaciones)}
          cargando={modificaciones.isPending}
          error={modificaciones.error}
        >
          {modificaciones.data && (
            <PanelAlertas
              alertas={modificaciones.data.items}
              vacio="Aquí llegarán las solicitudes de cambio del personal."
            />
          )}
        </Seccion>
        <Seccion
          titulo="Discrepancias nuevas"
          acciones={botonTodas('discrepancia', discrepancias.data?.total)}
          cargando={discrepancias.isPending}
          error={discrepancias.error}
        >
          {discrepancias.data && (
            <PanelAlertas
              alertas={discrepancias.data.items}
              vacio="Las discrepancias que detecte la revisión aparecerán aquí."
            />
          )}
        </Seccion>
        <Seccion
          titulo="Funcionarios conectados"
          cargando={conectados.isPending}
          error={conectados.error}
        >
          {conectados.data && (
            <PanelConectados conectados={conectados.data.items} />
          )}
        </Seccion>
      </div>
    </>
  )
}
