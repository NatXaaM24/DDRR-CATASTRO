import uuid

from fastapi import APIRouter, status

from app.core.db import DbSession
from app.core.paginacion import Pagina, ParametrosPagina
from app.modules.auth.dependencies import CualquierRol, SoloEncargado, SoloFuncionario
from app.modules.modificaciones.models import EstadoSolicitud
from app.modules.modificaciones.schemas import (
    Aprobacion,
    CampoModificable,
    Rechazo,
    SolicitudCrear,
    SolicitudSalida,
)
from app.modules.modificaciones.service import ModificacionService

router = APIRouter(prefix="/modificaciones", tags=["Modificaciones"])


@router.get("/campos", response_model=list[CampoModificable])
def campos(_usuario: CualquierRol) -> list[CampoModificable]:
    return ModificacionService.campos()


@router.post("", response_model=SolicitudSalida, status_code=status.HTTP_201_CREATED)
def solicitar(datos: SolicitudCrear, usuario: SoloFuncionario, db: DbSession) -> SolicitudSalida:
    return ModificacionService(db).solicitar(datos, usuario)


@router.get("", response_model=Pagina[SolicitudSalida])
def listar(
    usuario: CualquierRol,
    db: DbSession,
    paginacion: ParametrosPagina,
    estado: EstadoSolicitud | None = None,
    documento_id: uuid.UUID | None = None,
) -> Pagina[SolicitudSalida]:
    items, total = ModificacionService(db).listar(
        usuario,
        estado=estado,
        documento_id=documento_id,
        pagina=paginacion.pagina,
        tamano=paginacion.tamano,
    )
    return Pagina(items=items, total=total, pagina=paginacion.pagina, tamano=paginacion.tamano)


@router.get("/{solicitud_id}", response_model=SolicitudSalida)
def obtener(solicitud_id: uuid.UUID, usuario: CualquierRol, db: DbSession) -> SolicitudSalida:
    return ModificacionService(db).obtener(solicitud_id, usuario)


@router.post("/{solicitud_id}/aprobar", response_model=SolicitudSalida)
def aprobar(
    solicitud_id: uuid.UUID, datos: Aprobacion, encargado: SoloEncargado, db: DbSession
) -> SolicitudSalida:
    return ModificacionService(db).aprobar(solicitud_id, encargado, datos.observacion)


@router.post("/{solicitud_id}/rechazar", response_model=SolicitudSalida)
def rechazar(
    solicitud_id: uuid.UUID, datos: Rechazo, encargado: SoloEncargado, db: DbSession
) -> SolicitudSalida:
    return ModificacionService(db).rechazar(solicitud_id, encargado, datos.observacion)
