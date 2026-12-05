import uuid

from fastapi import APIRouter, Response, status

from app.core.db import DbSession
from app.core.paginacion import Pagina, ParametrosPagina
from app.modules.auth.dependencies import CualquierRol, SoloEncargado
from app.modules.documentos_ddrr.schemas import (
    DocumentoDdrrEntrada,
    DocumentoDdrrResumen,
    DocumentoDdrrSalida,
)
from app.modules.documentos_ddrr.service import DocumentoDdrrService

router = APIRouter(prefix="/documentos-ddrr", tags=["Documentos DDRR"])


# Registrar y editar: solo el encargado. Ver y exportar: ambos roles.


@router.post("", response_model=DocumentoDdrrSalida, status_code=status.HTTP_201_CREATED)
def registrar(
    datos: DocumentoDdrrEntrada, encargado: SoloEncargado, db: DbSession
) -> DocumentoDdrrSalida:
    return DocumentoDdrrService(db).registrar(datos, encargado)


@router.get("", response_model=Pagina[DocumentoDdrrResumen])
def listar(
    _usuario: CualquierRol,
    db: DbSession,
    paginacion: ParametrosPagina,
    buscar: str | None = None,
) -> Pagina[DocumentoDdrrResumen]:
    documentos, total = DocumentoDdrrService(db).listar(
        buscar=buscar, pagina=paginacion.pagina, tamano=paginacion.tamano
    )
    return Pagina(
        items=[DocumentoDdrrResumen.model_validate(d) for d in documentos],
        total=total,
        pagina=paginacion.pagina,
        tamano=paginacion.tamano,
    )


@router.get("/{documento_id}", response_model=DocumentoDdrrSalida)
def obtener(documento_id: uuid.UUID, _usuario: CualquierRol, db: DbSession) -> DocumentoDdrrSalida:
    return DocumentoDdrrService(db).obtener(documento_id)


@router.put("/{documento_id}", response_model=DocumentoDdrrSalida)
def editar(
    documento_id: uuid.UUID,
    datos: DocumentoDdrrEntrada,
    encargado: SoloEncargado,
    db: DbSession,
) -> DocumentoDdrrSalida:
    return DocumentoDdrrService(db).editar(documento_id, datos, encargado)


def _descarga(contenido: bytes, nombre: str, media_type: str) -> Response:
    return Response(
        content=contenido,
        media_type=media_type,
        headers={
            "Content-Disposition": f'attachment; filename="{nombre}"',
            "Cache-Control": "no-store",
        },
    )


@router.get("/{documento_id}/pdf", response_class=Response)
def exportar_pdf(documento_id: uuid.UUID, usuario: CualquierRol, db: DbSession) -> Response:
    contenido, nombre = DocumentoDdrrService(db).exportar_pdf(documento_id, usuario)
    return _descarga(contenido, nombre, "application/pdf")


@router.get("/{documento_id}/json", response_class=Response)
def exportar_json(documento_id: uuid.UUID, usuario: CualquierRol, db: DbSession) -> Response:
    contenido, nombre = DocumentoDdrrService(db).exportar_json(documento_id, usuario)
    return _descarga(contenido, nombre, "application/json")
