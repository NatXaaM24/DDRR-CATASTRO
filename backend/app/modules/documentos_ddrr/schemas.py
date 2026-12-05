import uuid
from datetime import UTC, datetime
from decimal import Decimal
from typing import Annotated

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    ValidationInfo,
    field_serializer,
    field_validator,
)

# Matrícula computarizada del folio real, p. ej. "3.01.1.01.0001234".
PATRON_MATRICULA = r"^\d\.\d{2}\.\d\.\d{2}\.\d{7}$"
# Números de documento y de trámite: letras, dígitos, guiones y barras.
PATRON_NUMERO = r"^[A-Za-z0-9][A-Za-z0-9\-/]{0,29}$"


def _sin_espacios_dobles(texto: str) -> str:
    return " ".join(texto.split())


def _sin_repetidos(valores: list[str]) -> list[str]:
    vistos = {v.casefold() for v in valores}
    if len(vistos) != len(valores):
        raise ValueError("Hay elementos repetidos en la lista.")
    return valores


Numero = Annotated[
    str, StringConstraints(strip_whitespace=True, pattern=PATRON_NUMERO, max_length=30)
]
Texto300 = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=300),
    AfterValidator(_sin_espacios_dobles),
]
Texto200 = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=200),
    AfterValidator(_sin_espacios_dobles),
]
Superficie = Annotated[Decimal, Field(max_digits=12, decimal_places=2)]


class Colindancias(BaseModel):
    norte: Texto300
    sur: Texto300
    este: Texto300
    oeste: Texto300


class DocumentoDdrrEntrada(BaseModel):
    """Datos del formulario; se usa igual para registrar (POST) y editar (PUT)."""

    model_config = ConfigDict(extra="forbid")

    numero_documento: Numero
    numero_tramite: Numero
    matricula: Annotated[str, StringConstraints(strip_whitespace=True, pattern=PATRON_MATRICULA)]
    superficie_m2: Annotated[Superficie, Field(gt=0)]
    superficie_restante_m2: Annotated[Superficie, Field(ge=0)]
    ubicacion: Texto300
    denominacion: Texto200
    colindancias: Colindancias
    catastro_nombre: Texto200
    propietarios: Annotated[
        list[Texto200], Field(min_length=1, max_length=50), AfterValidator(_sin_repetidos)
    ]
    restricciones: Annotated[
        list[Texto300], Field(max_length=50), AfterValidator(_sin_repetidos)
    ] = []
    tramites_pendientes: Annotated[
        list[Texto300], Field(max_length=50), AfterValidator(_sin_repetidos)
    ] = []

    # Validador de campo (no de modelo) para que el error señale este campo.
    @field_validator("superficie_restante_m2")
    @classmethod
    def _restante_no_supera_superficie(cls, valor: Decimal, info: ValidationInfo) -> Decimal:
        superficie = info.data.get("superficie_m2")
        if superficie is not None and valor > superficie:
            raise ValueError("La superficie restante no puede superar la superficie.")
        return valor


class _FechasUtc(BaseModel):
    @field_serializer("fecha_registro", "created_at", "updated_at", check_fields=False)
    def _iso_utc(self, valor: datetime) -> str:
        """Fechas en ISO 8601 y en UTC, p. ej. 2026-12-05T14:03:00Z."""
        return valor.astimezone(UTC).isoformat().replace("+00:00", "Z")


class DocumentoDdrrResumen(_FechasUtc):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    numero_documento: str
    numero_tramite: str
    matricula: str
    denominacion: str
    fecha_registro: datetime


class InmuebleExportado(BaseModel):
    matricula: str
    superficie_m2: Decimal
    superficie_restante_m2: Decimal
    ubicacion: str
    denominacion: str


class CatastroExportado(BaseModel):
    nombre: str
    propietarios_vigentes: list[str]


class DocumentoDdrrExportado(_FechasUtc):
    """Forma del JSON exportado: por secciones, como el formulario, y sin los ids
    de los usuarios que lo registraron o editaron."""

    id: uuid.UUID
    numero_documento: str
    numero_tramite: str
    fecha_registro: datetime
    inmueble: InmuebleExportado
    colindancias: Colindancias
    catastro: CatastroExportado
    restricciones_vigentes: list[str]
    tramites_pendientes: list[str]


class DocumentoDdrrSalida(_FechasUtc):
    id: uuid.UUID
    numero_documento: str
    numero_tramite: str
    matricula: str
    superficie_m2: Decimal
    superficie_restante_m2: Decimal
    ubicacion: str
    denominacion: str
    colindancias: Colindancias
    catastro_nombre: str
    propietarios: list[str]
    restricciones: list[str]
    tramites_pendientes: list[str]
    fecha_registro: datetime
    registrado_por_id: uuid.UUID
    actualizado_por_id: uuid.UUID | None
    created_at: datetime
    updated_at: datetime
