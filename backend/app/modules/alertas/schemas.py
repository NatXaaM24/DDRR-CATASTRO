import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.modules.alertas.models import EstadoAlerta, TipoAlerta


class DiscrepanciaEntrada(BaseModel):
    """Una discrepancia tal como la entrega la revisión (R-IA-10)."""

    campo: str = Field(min_length=1, max_length=100)
    valor_documento: str | None = None
    valor_referencia: str | None = None
    motivo: str = Field(min_length=1)


class AlertaSalida(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    tipo: TipoAlerta
    estado: EstadoAlerta
    documento_id: uuid.UUID
    destinatario_id: uuid.UUID | None
    solicitud_id: uuid.UUID | None
    campo: str
    valor_documento: str | None
    valor_referencia: str | None
    motivo: str
    leida_en: datetime | None
    created_at: datetime


class ConteoEstado(BaseModel):
    estado: EstadoAlerta
    total: int


class ConteoTipo(BaseModel):
    tipo: TipoAlerta
    total: int


class ResumenAlertas(BaseModel):
    total: int
    por_estado: list[ConteoEstado]
    por_tipo: list[ConteoTipo]


class ResumenDocumento(BaseModel):
    documento_id: uuid.UUID
    nombre_original: str
    total: int
    nuevas: int


class MarcadasSalida(BaseModel):
    marcadas: int
