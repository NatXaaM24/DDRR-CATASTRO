import enum
import uuid
from datetime import datetime

from sqlalchemy import DateTime, Enum, ForeignKey, Index, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import ModeloBase


class TipoAlerta(enum.StrEnum):
    discrepancia = "discrepancia"  # hallada en la revisión (R-IA-10)
    modificacion = "modificacion"  # aviso de una solicitud de cambio (T-7.5)


class EstadoAlerta(enum.StrEnum):
    nueva = "nueva"
    leida = "leida"


class Alerta(ModeloBase):
    """Aviso sobre un documento: una discrepancia o una notificación de modificación."""

    __tablename__ = "alertas"
    __table_args__ = (Index("ix_alertas_documento_estado", "documento_id", "estado"),)

    tipo: Mapped[TipoAlerta] = mapped_column(Enum(TipoAlerta, name="tipo_alerta"), index=True)
    estado: Mapped[EstadoAlerta] = mapped_column(
        Enum(EstadoAlerta, name="estado_alerta"),
        default=EstadoAlerta.nueva,
        server_default=EstadoAlerta.nueva.value,
        index=True,
    )
    # RESTRICT: los documentos no se borran; sus alertas se conservan.
    documento_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("documentos.id", ondelete="RESTRICT")
    )
    # Quién debe verla. Vacío: es para los encargados.
    destinatario_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("usuarios.id", ondelete="SET NULL"), index=True
    )
    # Solicitud de cambio que originó el aviso (solo en las de tipo modificacion).
    solicitud_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("solicitudes_modificacion.id", ondelete="SET NULL"), index=True
    )
    # R-IA-10: el campo, el valor encontrado en cada fuente y el motivo.
    campo: Mapped[str] = mapped_column(String(100))
    valor_documento: Mapped[str | None] = mapped_column(Text)
    valor_referencia: Mapped[str | None] = mapped_column(Text)
    motivo: Mapped[str] = mapped_column(Text)
    leida_en: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
