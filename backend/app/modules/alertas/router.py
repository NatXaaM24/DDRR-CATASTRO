import uuid

from fastapi import APIRouter

from app.core.db import DbSession
from app.core.paginacion import Pagina, ParametrosPagina
from app.modules.alertas.models import EstadoAlerta, TipoAlerta
from app.modules.alertas.schemas import (
    AlertaSalida,
    MarcadasSalida,
    ResumenAlertas,
    ResumenDocumento,
)
from app.modules.alertas.service import AlertaService
from app.modules.auth.dependencies import CualquierRol, SoloEncargado

router = APIRouter(prefix="/alertas", tags=["Alertas"])


@router.get("", response_model=Pagina[AlertaSalida])
def listar(
    usuario: CualquierRol,
    db: DbSession,
    paginacion: ParametrosPagina,
    estado: EstadoAlerta | None = None,
    tipo: TipoAlerta | None = None,
    documento_id: uuid.UUID | None = None,
    para_encargados: bool = False,
) -> Pagina[AlertaSalida]:
    alertas, total = AlertaService(db).listar(
        usuario,
        estado=estado,
        tipo=tipo,
        documento_id=documento_id,
        para_encargados=para_encargados,
        pagina=paginacion.pagina,
        tamano=paginacion.tamano,
    )
    return Pagina(
        items=[AlertaSalida.model_validate(a) for a in alertas],
        total=total,
        pagina=paginacion.pagina,
        tamano=paginacion.tamano,
    )


@router.get("/resumen", response_model=ResumenAlertas)
def resumen(encargado: SoloEncargado, db: DbSession) -> ResumenAlertas:
    return AlertaService(db).resumen()


@router.get("/resumen/documentos", response_model=Pagina[ResumenDocumento])
def resumen_por_documento(
    encargado: SoloEncargado, db: DbSession, paginacion: ParametrosPagina
) -> Pagina[ResumenDocumento]:
    filas, total = AlertaService(db).resumen_por_documento(
        pagina=paginacion.pagina, tamano=paginacion.tamano
    )
    return Pagina(items=filas, total=total, pagina=paginacion.pagina, tamano=paginacion.tamano)


@router.post("/leidas", response_model=MarcadasSalida)
def marcar_todas_leidas(
    usuario: CualquierRol,
    db: DbSession,
    tipo: TipoAlerta | None = None,
    para_encargados: bool = False,
) -> MarcadasSalida:
    cantidad = AlertaService(db).marcar_todas_leidas(
        usuario, tipo=tipo, para_encargados=para_encargados
    )
    return MarcadasSalida(marcadas=cantidad)


@router.post("/{alerta_id}/leida", response_model=AlertaSalida)
def marcar_leida(alerta_id: uuid.UUID, usuario: CualquierRol, db: DbSession) -> AlertaSalida:
    return AlertaSalida.model_validate(AlertaService(db).marcar_leida(alerta_id, usuario))
