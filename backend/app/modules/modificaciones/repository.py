import uuid
from datetime import datetime

from sqlalchemy import Select, func, select
from sqlalchemy.orm import Session, aliased

from app.modules.documentos.models import Documento
from app.modules.funcionarios.models import Usuario
from app.modules.modificaciones.models import (
    EstadoSolicitud,
    ObjetivoModificacion,
    SolicitudModificacion,
)

# Solicitud con los nombres que se muestran: documento, solicitante y quien resolvió.
type FilaSolicitud = tuple[SolicitudModificacion, str, str, str | None]

_Solicitante = aliased(Usuario)
_Resolutor = aliased(Usuario)


def _con_nombres() -> Select[tuple[SolicitudModificacion, str, str, str | None]]:
    """Solo lectura de los nombres de documento y usuarios, para mostrarlos."""
    return (
        select(
            SolicitudModificacion,
            Documento.nombre_original,
            _Solicitante.nombre_completo,
            _Resolutor.nombre_completo,
        )
        .join(Documento, Documento.id == SolicitudModificacion.documento_id)
        .join(_Solicitante, _Solicitante.id == SolicitudModificacion.solicitante_id)
        .outerjoin(_Resolutor, _Resolutor.id == SolicitudModificacion.resuelta_por_id)
    )


class SolicitudRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def crear(self, solicitud: SolicitudModificacion) -> SolicitudModificacion:
        self.db.add(solicitud)
        self.db.flush()
        return solicitud

    def obtener_con_nombres(self, solicitud_id: uuid.UUID) -> FilaSolicitud | None:
        fila = self.db.execute(
            _con_nombres().where(SolicitudModificacion.id == solicitud_id)
        ).first()
        return None if fila is None else (fila[0], fila[1], fila[2], fila[3])

    def obtener_para_actualizar(self, solicitud_id: uuid.UUID) -> SolicitudModificacion | None:
        """Bloquea la solicitud hasta el commit: dos encargados no la resuelven a la vez."""
        return self.db.get(
            SolicitudModificacion, solicitud_id, with_for_update=True, populate_existing=True
        )

    def resolver(
        self,
        solicitud: SolicitudModificacion,
        *,
        estado: EstadoSolicitud,
        resuelta_por_id: uuid.UUID,
        cuando: datetime,
        observacion: str | None,
    ) -> None:
        solicitud.estado = estado
        solicitud.resuelta_por_id = resuelta_por_id
        solicitud.resuelta_en = cuando
        solicitud.observacion = observacion
        self.db.flush()

    def existe_pendiente(
        self, objetivo: ObjetivoModificacion, registro_id: uuid.UUID, campo: str
    ) -> bool:
        consulta = select(SolicitudModificacion.id).where(
            SolicitudModificacion.objetivo == objetivo,
            SolicitudModificacion.registro_id == registro_id,
            SolicitudModificacion.campo == campo,
            SolicitudModificacion.estado == EstadoSolicitud.pendiente,
        )
        return self.db.scalar(consulta) is not None

    def listar(
        self,
        *,
        solicitante_id: uuid.UUID | None,
        estado: EstadoSolicitud | None,
        documento_id: uuid.UUID | None,
        limite: int,
        offset: int,
    ) -> tuple[list[FilaSolicitud], int]:
        filtros = []
        if solicitante_id is not None:
            filtros.append(SolicitudModificacion.solicitante_id == solicitante_id)
        if estado is not None:
            filtros.append(SolicitudModificacion.estado == estado)
        if documento_id is not None:
            filtros.append(SolicitudModificacion.documento_id == documento_id)

        total = (
            self.db.scalar(select(func.count()).select_from(SolicitudModificacion).where(*filtros))
            or 0
        )
        orden = [SolicitudModificacion.created_at.desc(), SolicitudModificacion.id.desc()]
        if estado == EstadoSolicitud.pendiente:
            # Entre las pendientes, primero las que afectan a DDRR.
            orden.insert(0, SolicitudModificacion.afecta_ddrr.desc())
        consulta = _con_nombres().where(*filtros).order_by(*orden).limit(limite).offset(offset)
        filas = [(s, d, n, r) for s, d, n, r in self.db.execute(consulta)]
        return filas, total
