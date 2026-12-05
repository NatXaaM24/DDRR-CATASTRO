import { Insignia, type Tono } from '../../components/ui'
import { NOMBRES_ESTADO_SOLICITUD, type EstadoSolicitud } from './types'

const TONO: Record<EstadoSolicitud, Tono> = {
  pendiente: 'ambar',
  aprobada: 'verde',
  rechazada: 'rojo',
}

export function InsigniaSolicitud({ estado }: { estado: EstadoSolicitud }) {
  return (
    <Insignia tono={TONO[estado]}>{NOMBRES_ESTADO_SOLICITUD[estado]}</Insignia>
  )
}
