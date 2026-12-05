import uuid

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.modules.documentos_ddrr.models import DocumentoDdrr


class DocumentoDdrrRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def crear(self, documento: DocumentoDdrr) -> DocumentoDdrr:
        self.db.add(documento)
        self.db.flush()
        return documento

    def guardar(self) -> None:
        self.db.flush()

    def obtener_por_id(self, documento_id: uuid.UUID) -> DocumentoDdrr | None:
        return self.db.get(DocumentoDdrr, documento_id)

    def existe_numero(self, numero_documento: str, *, excepto: uuid.UUID | None = None) -> bool:
        consulta = select(DocumentoDdrr.id).where(
            DocumentoDdrr.numero_documento == numero_documento
        )
        if excepto is not None:
            consulta = consulta.where(DocumentoDdrr.id != excepto)
        return self.db.scalar(consulta) is not None

    def listar(
        self, *, buscar: str | None, limite: int, offset: int
    ) -> tuple[list[DocumentoDdrr], int]:
        filtros = []
        if buscar:
            # Los comodines que escriba el usuario se buscan como texto.
            literal = buscar.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
            patron = f"%{literal}%"
            columnas = (
                DocumentoDdrr.numero_documento,
                DocumentoDdrr.numero_tramite,
                DocumentoDdrr.matricula,
                DocumentoDdrr.denominacion,
            )
            filtros.append(or_(*(c.ilike(patron, escape="\\") for c in columnas)))
        total = self.db.scalar(select(func.count()).select_from(DocumentoDdrr).where(*filtros)) or 0
        consulta = (
            select(DocumentoDdrr)
            .where(*filtros)
            .order_by(DocumentoDdrr.fecha_registro.desc(), DocumentoDdrr.id.desc())
            .limit(limite)
            .offset(offset)
        )
        return list(self.db.scalars(consulta)), total
