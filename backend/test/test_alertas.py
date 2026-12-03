import uuid

import pytest
from sqlalchemy import delete

from app.core.db import SessionLocal
from app.modules.alertas.models import Alerta, EstadoAlerta, TipoAlerta
from app.modules.alertas.schemas import DiscrepanciaEntrada
from app.modules.alertas.service import AlertaService
from app.modules.documentos.models import Documento, TipoDocumento

URL = "/api/v1/alertas"


def _documento(usuario_id: uuid.UUID, nombre: str = "folio.pdf") -> uuid.UUID:
    """Fila de documento sin archivo: para las alertas basta con que exista."""
    with SessionLocal() as db:
        documento = Documento(
            tipo=TipoDocumento.folio_real,
            nombre_original=nombre,
            ruta=f"documentos/{uuid.uuid4()}.pdf",
            hash_sha256=uuid.uuid4().hex * 2,
            tamano_bytes=1,
            usuario_id=usuario_id,
        )
        db.add(documento)
        db.commit()
        return documento.id


def _discrepancias(
    documento_id: uuid.UUID, destinatario_id: uuid.UUID | None, cantidad: int = 2
) -> list[uuid.UUID]:
    with SessionLocal() as db:
        alertas = AlertaService(db).crear_desde_discrepancias(
            documento_id,
            [
                DiscrepanciaEntrada(
                    campo=f"superficie_{i}",
                    valor_documento="250 m2",
                    valor_referencia="245 m2",
                    motivo="La superficie no coincide con Catastro.",
                )
                for i in range(cantidad)
            ],
            destinatario_id=destinatario_id,
        )
        db.commit()
        return [a.id for a in alertas]


@pytest.fixture
def documento(limpieza, funcionario):
    """Documento del funcionario; al terminar borra sus alertas y el documento."""
    documento_id = _documento(funcionario.id)
    yield documento_id
    with SessionLocal() as db:
        db.execute(delete(Alerta).where(Alerta.documento_id == documento_id))
        db.execute(delete(Documento).where(Documento.id == documento_id))
        db.commit()


def test_crear_desde_discrepancias_guarda_campo_valores_y_motivo(documento, funcionario):
    ids = _discrepancias(documento, funcionario.id)
    with SessionLocal() as db:
        alerta = db.get(Alerta, ids[0])
        assert alerta is not None
        assert alerta.tipo == TipoAlerta.discrepancia
        assert alerta.estado == EstadoAlerta.nueva
        assert alerta.valor_documento == "250 m2"
        assert alerta.valor_referencia == "245 m2"
        assert alerta.leida_en is None


def test_funcionario_solo_ve_sus_alertas(
    cliente, documento, funcionario, h_funcionario, h_otro_funcionario
):
    _discrepancias(documento, funcionario.id)
    propias = cliente.get(URL, headers=h_funcionario, params={"documento_id": str(documento)})
    ajenas = cliente.get(URL, headers=h_otro_funcionario, params={"documento_id": str(documento)})
    assert propias.status_code == 200
    assert propias.json()["total"] == 2
    assert ajenas.json()["total"] == 0


def test_encargado_ve_todas(cliente, documento, funcionario, h_encargado):
    _discrepancias(documento, funcionario.id)
    _discrepancias(documento, None, cantidad=1)
    r = cliente.get(URL, headers=h_encargado, params={"documento_id": str(documento)})
    assert r.json()["total"] == 3


def test_marcar_leida(cliente, documento, funcionario, h_funcionario):
    alerta_id = _discrepancias(documento, funcionario.id, cantidad=1)[0]
    r = cliente.post(f"{URL}/{alerta_id}/leida", headers=h_funcionario)
    assert r.status_code == 200
    assert r.json()["estado"] == "leida"
    assert r.json()["leida_en"] is not None
    # Repetirlo no cambia nada.
    otra = cliente.post(f"{URL}/{alerta_id}/leida", headers=h_funcionario)
    assert otra.json()["leida_en"] == r.json()["leida_en"]


def test_no_puede_marcar_alerta_ajena(cliente, documento, funcionario, h_otro_funcionario):
    alerta_id = _discrepancias(documento, funcionario.id, cantidad=1)[0]
    r = cliente.post(f"{URL}/{alerta_id}/leida", headers=h_otro_funcionario)
    assert r.status_code == 404
    assert r.json()["code"] == "no_encontrado"


def test_marcar_todas_leidas_solo_las_propias(
    cliente, documento, funcionario, h_funcionario, h_encargado
):
    _discrepancias(documento, funcionario.id, cantidad=2)
    _discrepancias(documento, None, cantidad=1)
    r = cliente.post(f"{URL}/leidas", headers=h_funcionario)
    assert r.json()["marcadas"] == 2
    nuevas = cliente.get(
        URL, headers=h_encargado, params={"documento_id": str(documento), "estado": "nueva"}
    )
    assert nuevas.json()["total"] == 1


def test_resumen_por_estado_y_tipo(cliente, documento, funcionario, h_encargado):
    antes = cliente.get(f"{URL}/resumen", headers=h_encargado).json()
    ids = _discrepancias(documento, funcionario.id, cantidad=3)
    cliente.post(f"{URL}/{ids[0]}/leida", headers=h_encargado)

    r = cliente.get(f"{URL}/resumen", headers=h_encargado)
    assert r.status_code == 200
    despues = r.json()

    def conteo(resumen: dict, clave: str, valor: str) -> int:
        return next(c["total"] for c in resumen[f"por_{clave}"] if c[clave] == valor)

    assert despues["total"] - antes["total"] == 3
    assert conteo(despues, "estado", "nueva") - conteo(antes, "estado", "nueva") == 2
    assert conteo(despues, "estado", "leida") - conteo(antes, "estado", "leida") == 1
    assert conteo(despues, "tipo", "discrepancia") - conteo(antes, "tipo", "discrepancia") == 3
    # Los estados y tipos sin alertas también aparecen.
    assert {c["estado"] for c in despues["por_estado"]} == {"nueva", "leida"}
    assert {c["tipo"] for c in despues["por_tipo"]} == {"discrepancia", "modificacion"}


def test_resumen_por_documento(cliente, documento, funcionario, h_encargado):
    ids = _discrepancias(documento, funcionario.id, cantidad=3)
    cliente.post(f"{URL}/{ids[0]}/leida", headers=h_encargado)

    r = cliente.get(f"{URL}/resumen/documentos", headers=h_encargado, params={"tamano": 100})
    assert r.status_code == 200
    fila = next(f for f in r.json()["items"] if f["documento_id"] == str(documento))
    assert fila == {
        "documento_id": str(documento),
        "nombre_original": "folio.pdf",
        "total": 3,
        "nuevas": 2,
    }


@pytest.mark.parametrize("ruta", ["/resumen", "/resumen/documentos"])
def test_resumenes_solo_encargado(cliente, h_funcionario, ruta):
    r = cliente.get(f"{URL}{ruta}", headers=h_funcionario)
    assert r.status_code == 403
    assert r.json()["code"] == "sin_permiso"
