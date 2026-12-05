import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Numeric, String, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import ModeloBase


class DocumentoDdrr(ModeloBase):
    """Formulario de registro de un inmueble en Derechos Reales.

    Las listas (propietarios, restricciones y trámites pendientes) se guardan
    como arreglos JSON de textos en la misma fila: siempre se leen y se
    escriben junto con el documento.
    """

    __tablename__ = "documentos_ddrr"
    __table_args__ = (
        CheckConstraint("superficie_m2 > 0", name="superficie_positiva"),
        CheckConstraint(
            "superficie_restante_m2 >= 0 AND superficie_restante_m2 <= superficie_m2",
            name="superficie_restante_valida",
        ),
    )

    # Cabecera.
    numero_documento: Mapped[str] = mapped_column(String(30), unique=True)
    numero_tramite: Mapped[str] = mapped_column(String(30), index=True)
    # Inmueble.
    matricula: Mapped[str] = mapped_column(String(30), index=True)
    superficie_m2: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    superficie_restante_m2: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    ubicacion: Mapped[str] = mapped_column(String(300))
    denominacion: Mapped[str] = mapped_column(String(200))
    # Colindancias.
    colindancia_norte: Mapped[str] = mapped_column(String(300))
    colindancia_sur: Mapped[str] = mapped_column(String(300))
    colindancia_este: Mapped[str] = mapped_column(String(300))
    colindancia_oeste: Mapped[str] = mapped_column(String(300))
    # Catastro.
    catastro_nombre: Mapped[str] = mapped_column(String(200))
    propietarios: Mapped[list[str]] = mapped_column(JSONB)
    restricciones: Mapped[list[str]] = mapped_column(JSONB)
    tramites_pendientes: Mapped[list[str]] = mapped_column(JSONB)

    # Momento del registro, en UTC; lo fija el servidor y no cambia al editar.
    fecha_registro: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    # RESTRICT: un usuario con registros no se borra (se desactiva).
    registrado_por_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("usuarios.id", ondelete="RESTRICT"), index=True
    )
    actualizado_por_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("usuarios.id", ondelete="SET NULL")
    )
