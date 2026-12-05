"""Pruebas del módulo `documentos_ddrr`: servicio, endpoints, roles y exportación PDF."""

import random
import uuid
from datetime import date
from decimal import Decimal

import pymupdf
import pytest
from sqlalchemy import delete, select

from app.core.db import SessionLocal
from app.modules.bitacora.models import Bitacora
from app.modules.ddrr_catastro.models import Partida
from app.modules.documentos_ddrr.models import DocumentoDdrr

URL = "/api/v1/documentos-ddrr"


@pytest.fixture
def matricula(limpieza):
    """Partida propia de la prueba, con formato válido; al terminar se borra todo.
    Depende de `limpieza` para borrar los documentos antes que a los usuarios."""
    valor = f"9.99.9.99.{random.randint(0, 9_999_999):07d}"
    with SessionLocal() as db:
        db.add(
            Partida(
                matricula=valor,
                titular_nombre="Titular de Prueba",
                titular_ci="1234567",
                superficie_m2=Decimal("300.00"),
                direccion="Calle de Prueba N° 1",
                codigo_catastral="T-0000",
                fecha_inscripcion=date(2020, 5, 10),
            )
        )
        db.commit()
    yield valor
    with SessionLocal() as db:
        ids = select(DocumentoDdrr.id).where(DocumentoDdrr.matricula == valor)
        db.execute(delete(Bitacora).where(Bitacora.entidad_id.in_(ids)))
        db.execute(delete(DocumentoDdrr).where(DocumentoDdrr.matricula == valor))
        db.execute(delete(Partida).where(Partida.matricula == valor))
        db.commit()


def _datos(matricula: str, /, **cambios: object) -> dict[str, object]:
    datos: dict[str, object] = {
        "numero_documento": f"D-{uuid.uuid4().hex[:8]}",
        "numero_tramite": "TR-2026/0042",
        "matricula": matricula,
        "superficie_m2": "300.50",
        "superficie_restante_m2": "120",
        "ubicacion": "Calle Jordán N° 245, zona central",
        "denominacion": "Lote 7, manzana 12",
        "colindancias": {
            "norte": "Lote 6",
            "sur": "Calle Jordán",
            "este": "Lote 8",
            "oeste": "Pasaje sin nombre",
        },
        "catastro_nombre": "Urbanización Central",
        "propietarios": ["Juan Carlos Mamani Quispe", "María Elena Rojas Vargas"],
        "restricciones": ["Hipoteca a favor del Banco Ejemplo"],
        "tramites_pendientes": [],
    }
    return datos | cambios


@pytest.fixture
def registrado(cliente, matricula, h_encargado) -> dict:
    respuesta = cliente.post(URL, headers=h_encargado, json=_datos(matricula))
    assert respuesta.status_code == 201, respuesta.text
    return respuesta.json()


def _bitacora(entidad_id: str) -> list[Bitacora]:
    with SessionLocal() as db:
        consulta = (
            select(Bitacora)
            .where(Bitacora.entidad_id == uuid.UUID(entidad_id))
            .order_by(Bitacora.created_at)
        )
        return list(db.scalars(consulta))


# ---------- Registrar ----------


def test_encargado_registra(registrado, encargado):
    assert registrado["superficie_m2"] == "300.50"
    assert registrado["superficie_restante_m2"] == "120.00"
    assert registrado["colindancias"]["oeste"] == "Pasaje sin nombre"
    assert registrado["propietarios"] == ["Juan Carlos Mamani Quispe", "María Elena Rojas Vargas"]
    assert registrado["tramites_pendientes"] == []
    assert registrado["registrado_por_id"] == str(encargado.id)
    # Fechas en ISO 8601 UTC.
    assert registrado["fecha_registro"].endswith("Z")
    assert registrado["updated_at"].endswith("Z")


def test_registrar_queda_en_bitacora_sin_datos_personales(registrado):
    [registro] = _bitacora(registrado["id"])
    assert registro.accion == "documento_ddrr_registrado"
    assert registro.detalle is None


def test_funcionario_no_registra_ni_edita(cliente, matricula, registrado, h_funcionario):
    assert cliente.post(URL, headers=h_funcionario, json=_datos(matricula)).status_code == 403
    edicion = cliente.put(
        f"{URL}/{registrado['id']}", headers=h_funcionario, json=_datos(matricula)
    )
    assert edicion.status_code == 403


def test_sin_sesion_no_hay_acceso(cliente, registrado):
    assert cliente.get(URL).status_code == 401
    assert cliente.get(f"{URL}/{registrado['id']}").status_code == 401


@pytest.mark.parametrize(
    ("cambios", "campo"),
    [
        ({"superficie_m2": "0"}, "superficie_m2"),
        ({"superficie_m2": "-5"}, "superficie_m2"),
        ({"superficie_restante_m2": "300.51"}, "superficie_restante_m2"),
        ({"superficie_restante_m2": "-1"}, "superficie_restante_m2"),
        ({"matricula": "3-01-1-01-0001234"}, "matricula"),
        ({"numero_documento": "con espacios"}, "numero_documento"),
        ({"propietarios": []}, "propietarios"),
        ({"propietarios": ["Ana Rojas", "ana rojas"]}, "propietarios"),
        ({"restricciones": ["  "]}, "restricciones"),
        ({"colindancias": {"norte": "Lote 6", "sur": "x", "este": "y"}}, "colindancias"),
        ({"campo_extra": "x"}, "campo_extra"),
    ],
)
def test_validaciones(cliente, matricula, h_encargado, cambios, campo):
    respuesta = cliente.post(URL, headers=h_encargado, json=_datos(matricula, **cambios))
    assert respuesta.status_code == 422
    cuerpo = respuesta.json()
    assert cuerpo["code"] == "datos_invalidos"
    assert campo in cuerpo["message"]


def test_matricula_no_inscrita(cliente, matricula, h_encargado):
    datos = _datos(matricula, matricula="9.99.9.99.0000000")
    respuesta = cliente.post(URL, headers=h_encargado, json=datos)
    assert respuesta.status_code == 422
    assert respuesta.json()["code"] == "regla_de_negocio"


def test_numero_de_documento_unico(cliente, matricula, registrado, h_encargado):
    datos = _datos(matricula, numero_documento=registrado["numero_documento"])
    respuesta = cliente.post(URL, headers=h_encargado, json=datos)
    assert respuesta.status_code == 409
    assert respuesta.json()["code"] == "documento_ddrr_duplicado"


# ---------- Consultar ----------


def test_funcionario_ve_y_busca(cliente, registrado, h_funcionario):
    detalle = cliente.get(f"{URL}/{registrado['id']}", headers=h_funcionario)
    assert detalle.status_code == 200
    assert detalle.json()["numero_documento"] == registrado["numero_documento"]

    lista = cliente.get(
        URL, headers=h_funcionario, params={"buscar": registrado["numero_documento"]}
    ).json()
    assert lista["total"] == 1
    assert lista["items"][0]["id"] == registrado["id"]
    assert set(lista["items"][0]) == {
        "id",
        "numero_documento",
        "numero_tramite",
        "matricula",
        "denominacion",
        "fecha_registro",
    }


def test_buscar_trata_los_comodines_como_texto(cliente, registrado, h_encargado):
    lista = cliente.get(URL, headers=h_encargado, params={"buscar": "%"}).json()
    assert registrado["id"] not in [d["id"] for d in lista["items"]]


def test_documento_inexistente(cliente, h_encargado):
    assert cliente.get(f"{URL}/{uuid.uuid4()}", headers=h_encargado).status_code == 404


# ---------- Editar ----------


def test_editar_registra_solo_los_nombres_de_los_campos(
    cliente, matricula, registrado, encargado, h_encargado
):
    datos = _datos(
        matricula,
        numero_documento=registrado["numero_documento"],
        superficie_restante_m2="100",
        propietarios=["Juan Carlos Mamani Quispe"],
        colindancias={
            "norte": "Lote 6-A",
            "sur": "Calle Jordán",
            "este": "Lote 8",
            "oeste": "Pasaje sin nombre",
        },
    )
    respuesta = cliente.put(f"{URL}/{registrado['id']}", headers=h_encargado, json=datos)
    assert respuesta.status_code == 200, respuesta.text
    cuerpo = respuesta.json()
    assert cuerpo["superficie_restante_m2"] == "100.00"
    assert cuerpo["propietarios"] == ["Juan Carlos Mamani Quispe"]
    assert cuerpo["colindancias"]["norte"] == "Lote 6-A"
    assert cuerpo["actualizado_por_id"] == str(encargado.id)
    # La fecha de registro no cambia al editar.
    assert cuerpo["fecha_registro"] == registrado["fecha_registro"]

    _, edicion = _bitacora(registrado["id"])
    assert edicion.accion == "documento_ddrr_editado"
    assert edicion.detalle == {
        "campos": ["colindancia_norte", "propietarios", "superficie_restante_m2"]
    }


def test_editar_sin_cambios_no_registra_nada(cliente, matricula, registrado, h_encargado):
    datos = _datos(matricula, numero_documento=registrado["numero_documento"])
    respuesta = cliente.put(f"{URL}/{registrado['id']}", headers=h_encargado, json=datos)
    assert respuesta.status_code == 200
    assert len(_bitacora(registrado["id"])) == 1


def test_editar_no_puede_tomar_el_numero_de_otro(cliente, matricula, registrado, h_encargado):
    otro = cliente.post(URL, headers=h_encargado, json=_datos(matricula)).json()
    datos = _datos(matricula, numero_documento=registrado["numero_documento"])
    respuesta = cliente.put(f"{URL}/{otro['id']}", headers=h_encargado, json=datos)
    assert respuesta.status_code == 409


# ---------- Exportar ----------


def test_exportar_pdf(cliente, registrado, h_funcionario):
    respuesta = cliente.get(f"{URL}/{registrado['id']}/pdf", headers=h_funcionario)
    assert respuesta.status_code == 200
    assert respuesta.headers["content-type"] == "application/pdf"
    assert "attachment" in respuesta.headers["content-disposition"]
    assert respuesta.content.startswith(b"%PDF-")

    with pymupdf.open(stream=respuesta.content, filetype="pdf") as pdf:
        texto = "".join(pagina.get_text() for pagina in pdf)
    for esperado in (
        registrado["numero_documento"],
        "TR-2026/0042",
        "300.50 m²",
        "Pasaje sin nombre",
        "María Elena Rojas Vargas",
        "Hipoteca a favor del Banco Ejemplo",
        "Sin trámites pendientes.",
        "Recuadro reservado",
    ):
        assert esperado in texto

    ultimo = _bitacora(registrado["id"])[-1]
    assert ultimo.accion == "documento_ddrr_exportado"
    assert ultimo.detalle == {"formato": "pdf"}


def test_pdf_escapa_el_html(cliente, matricula, h_encargado):
    datos = _datos(matricula, denominacion="<b>Lote</b> & <i>casa</i>")
    creado = cliente.post(URL, headers=h_encargado, json=datos).json()
    contenido = cliente.get(f"{URL}/{creado['id']}/pdf", headers=h_encargado).content
    with pymupdf.open(stream=contenido, filetype="pdf") as pdf:
        assert "<b>Lote</b> & <i>casa</i>" in pdf[0].get_text()


def test_exportar_json(cliente, registrado, h_funcionario):
    respuesta = cliente.get(f"{URL}/{registrado['id']}/json", headers=h_funcionario)
    assert respuesta.status_code == 200
    assert respuesta.headers["content-type"].startswith("application/json")
    assert "attachment" in respuesta.headers["content-disposition"]
    assert ".json" in respuesta.headers["content-disposition"]
    # Acentos tal cual, no escapados.
    assert "María Elena Rojas Vargas".encode() in respuesta.content

    datos = respuesta.json()
    assert datos["numero_documento"] == registrado["numero_documento"]
    assert datos["fecha_registro"].endswith("Z")
    assert datos["inmueble"]["superficie_m2"] == "300.50"
    assert datos["catastro"] == {
        "nombre": "Urbanización Central",
        "propietarios_vigentes": registrado["propietarios"],
    }
    assert datos["restricciones_vigentes"] == ["Hipoteca a favor del Banco Ejemplo"]
    # Sin ids de usuarios.
    assert "registrado_por_id" not in respuesta.text
    assert registrado["registrado_por_id"] not in respuesta.text

    ultimo = _bitacora(registrado["id"])[-1]
    assert ultimo.accion == "documento_ddrr_exportado"
    assert ultimo.detalle == {"formato": "json"}


def test_exportar_inexistente(cliente, h_funcionario):
    for formato in ("pdf", "json"):
        respuesta = cliente.get(f"{URL}/{uuid.uuid4()}/{formato}", headers=h_funcionario)
        assert respuesta.status_code == 404


def test_exportar_exige_sesion(cliente, registrado):
    assert cliente.get(f"{URL}/{registrado['id']}/json").status_code == 401
