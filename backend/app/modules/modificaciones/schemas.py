import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.modules.modificaciones.models import EstadoSolicitud, ObjetivoModificacion

TipoValor = Literal["texto", "ci", "decimal", "fecha", "codigo"]


class CampoModificable(BaseModel):
    """Un dato que se puede pedir cambiar, y si el cambio afecta a DDRR (T-7.2)."""

    objetivo: ObjetivoModificacion
    campo: str
    etiqueta: str
    tipo: TipoValor
    afecta_ddrr: bool


class SolicitudCrear(BaseModel):
    documento_id: uuid.UUID
    objetivo: ObjetivoModificacion
    # Matrícula de la partida o código catastral del predio.
    identificador: str = Field(min_length=1, max_length=30)
    campo: str = Field(min_length=1, max_length=50)
    valor_propuesto: str = Field(min_length=1, max_length=300)
    motivo: str = Field(min_length=10, max_length=1000)


class Aprobacion(BaseModel):
    observacion: str | None = Field(default=None, max_length=1000)


class Rechazo(BaseModel):
    observacion: str = Field(min_length=5, max_length=1000)


class SolicitudSalida(BaseModel):
    id: uuid.UUID
    documento_id: uuid.UUID
    documento_nombre: str
    solicitante_id: uuid.UUID
    solicitante_nombre: str
    objetivo: ObjetivoModificacion
    identificador: str
    campo: str
    campo_etiqueta: str
    valor_actual: str
    valor_propuesto: str
    motivo: str
    afecta_ddrr: bool
    estado: EstadoSolicitud
    resuelta_por_nombre: str | None
    resuelta_en: datetime | None
    observacion: str | None
    created_at: datetime
