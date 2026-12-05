import enum
import uuid
from datetime import datetime

from sqlalchemy import Boolean, DateTime, Enum, ForeignKey, Index, String, Text, text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import ModeloBase


class ObjetivoModificacion(enum.StrEnum):
    """Registro al que apunta el cambio."""

    partida = "partida"  # Derechos Reales (DDRR)
    predio = "predio"  # Catastro


class EstadoSolicitud(enum.StrEnum):
    pendiente = "pendiente"
    aprobada = "aprobada"
    rechazada = "rechazada"


class SolicitudModificacion(ModeloBase):
    """Pedido de un funcionario para cambiar un dato de DDRR o Catastro (R-IA-2).

    El cambio solo se aplica cuando el encargado la aprueba.
    """

    __tablename__ = "solicitudes_modificacion"
    __table_args__ = (
        # Un mismo dato no puede tener dos solicitudes pendientes a la vez.
        Index(
            "uq_solicitudes_modificacion_pendiente",
            "objetivo",
            "registro_id",
            "campo",
            unique=True,
            postgresql_where=text("estado = 'pendiente'"),
        ),
    )

    # RESTRICT: los documentos no se borran; sus solicitudes se conservan.
    documento_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("documentos.id", ondelete="RESTRICT"), index=True
    )
    # RESTRICT: un usuario con solicitudes no se borra (se desactiva).
    solicitante_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("usuarios.id", ondelete="RESTRICT"), index=True
    )
    objetivo: Mapped[ObjetivoModificacion] = mapped_column(
        Enum(ObjetivoModificacion, name="objetivo_modificacion")
    )
    # Id de la partida o del predio (sin FK: apunta a una de dos tablas).
    registro_id: Mapped[uuid.UUID]
    # Matrícula o código catastral al momento de la solicitud, para mostrarlo.
    identificador: Mapped[str] = mapped_column(String(30))
    campo: Mapped[str] = mapped_column(String(50))
    # Valor que tenía el dato al solicitar: si cambia antes de aprobar, se rechaza aplicar.
    valor_actual: Mapped[str] = mapped_column(Text)
    valor_propuesto: Mapped[str] = mapped_column(Text)
    motivo: Mapped[str] = mapped_column(Text)
    # T-7.2: si el cambio afecta datos de DDRR.
    afecta_ddrr: Mapped[bool] = mapped_column(Boolean)
    estado: Mapped[EstadoSolicitud] = mapped_column(
        Enum(EstadoSolicitud, name="estado_solicitud"),
        default=EstadoSolicitud.pendiente,
        server_default=EstadoSolicitud.pendiente.value,
        index=True,
    )
    resuelta_por_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("usuarios.id", ondelete="SET NULL")
    )
    resuelta_en: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # Nota del encargado al resolver; obligatoria al rechazar.
    observacion: Mapped[str | None] = mapped_column(Text)
