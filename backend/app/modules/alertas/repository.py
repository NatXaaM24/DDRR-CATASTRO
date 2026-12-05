import uuid
from datetime import datetime

from sqlalchemy import case, func, select, update
from sqlalchemy.orm import Session

from app.modules.alertas.models import Alerta, EstadoAlerta, TipoAlerta
from app.modules.documentos.models import Documento


class AlertaRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def crear_varias(self, alertas: list[Alerta]) -> list[Alerta]:
        self.db.add_all(alertas)
        self.db.flush()
        return alertas

    def obtener_por_id(self, alerta_id: uuid.UUID) -> Alerta | None:
        return self.db.get(Alerta, alerta_id)

    def listar(
        self,
        *,
        destinatario_id: uuid.UUID | None,
        estado: EstadoAlerta | None,
        tipo: TipoAlerta | None,
        documento_id: uuid.UUID | None,
        limite: int,
        offset: int,
        para_encargados: bool = False,
    ) -> tuple[list[Alerta], int]:
        filtros = []
        if destinatario_id is not None:
            filtros.append(Alerta.destinatario_id == destinatario_id)
        if para_encargados:
            filtros.append(Alerta.destinatario_id.is_(None))
        if estado is not None:
            filtros.append(Alerta.estado == estado)
        if tipo is not None:
            filtros.append(Alerta.tipo == tipo)
        if documento_id is not None:
            filtros.append(Alerta.documento_id == documento_id)

        total = self.db.scalar(select(func.count()).select_from(Alerta).where(*filtros)) or 0
        consulta = (
            select(Alerta)
            .where(*filtros)
            .order_by(Alerta.created_at.desc(), Alerta.id.desc())
            .limit(limite)
            .offset(offset)
        )
        return list(self.db.scalars(consulta)), total

    def marcar_leida(self, alerta: Alerta, cuando: datetime) -> None:
        alerta.estado = EstadoAlerta.leida
        alerta.leida_en = cuando
        self.db.flush()

    def marcar_todas_leidas(
        self,
        *,
        destinatario_id: uuid.UUID | None,
        tipo: TipoAlerta | None,
        cuando: datetime,
        para_encargados: bool = False,
        solicitud_id: uuid.UUID | None = None,
    ) -> int:
        filtros = [Alerta.estado == EstadoAlerta.nueva]
        if destinatario_id is not None:
            filtros.append(Alerta.destinatario_id == destinatario_id)
        if para_encargados:
            filtros.append(Alerta.destinatario_id.is_(None))
        if solicitud_id is not None:
            filtros.append(Alerta.solicitud_id == solicitud_id)
        if tipo is not None:
            filtros.append(Alerta.tipo == tipo)
        resultado = self.db.execute(
            update(Alerta).where(*filtros).values(estado=EstadoAlerta.leida, leida_en=cuando)
        )
        return resultado.rowcount or 0

    def contar_por_estado(self) -> list[tuple[EstadoAlerta, int]]:
        consulta = select(Alerta.estado, func.count()).group_by(Alerta.estado)
        return [(estado, total) for estado, total in self.db.execute(consulta)]

    def contar_por_tipo(self) -> list[tuple[TipoAlerta, int]]:
        consulta = select(Alerta.tipo, func.count()).group_by(Alerta.tipo)
        return [(tipo, total) for tipo, total in self.db.execute(consulta)]

    def contar_por_documento(
        self, *, limite: int, offset: int
    ) -> tuple[list[tuple[uuid.UUID, str, int, int]], int]:
        """Alertas por documento, de más a menos. Solo lectura del nombre del documento."""
        total = func.count(Alerta.id)
        nuevas = func.count(case((Alerta.estado == EstadoAlerta.nueva, Alerta.id)))
        consulta = (
            select(Alerta.documento_id, Documento.nombre_original, total, nuevas)
            .join(Documento, Documento.id == Alerta.documento_id)
            .group_by(Alerta.documento_id, Documento.nombre_original)
            .order_by(nuevas.desc(), total.desc(), Alerta.documento_id)
            .limit(limite)
            .offset(offset)
        )
        cantidad = self.db.scalar(select(func.count(func.distinct(Alerta.documento_id)))) or 0
        filas = [(d, n, t, nu) for d, n, t, nu in self.db.execute(consulta)]
        return filas, cantidad
