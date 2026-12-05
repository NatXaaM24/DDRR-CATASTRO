"""Pruebas del módulo `modificaciones` (T-7.7): servicio y endpoints."""

import uuid
from datetime import date
from decimal import Decimal

import pytest
from sqlalchemy import delete, select

from app.core.db import SessionLocal
from app.core.errors import ReglaDeNegocio
from app.modules.alertas.models import Alerta, EstadoAlerta, TipoAlerta
from app.modules.bitacora.models import Bitacora
from app.modules.ddrr_catastro.models import Partida, Predio
from app.modules.ddrr_catastro.service import DdrrCatastroService
from app.modules.documentos.models import Documento, TipoDocumento
from app.modules.modificaciones.models import (
    EstadoSolicitud,
    ObjetivoModificacion,
    SolicitudModificacion,
)
from app.modules.modificaciones.service import CAMPOS, afecta_ddrr, convertir

URL = "/api/v1/modificaciones"
X0, Y0 = 802_100.0, 8_074_670.0
POLIGONO = f"POLYGON(({X0} {Y0}, {X0 + 12} {Y0}, {X0 + 12} {Y0 + 25}, {X0} {Y0 + 25}, {X0} {Y0}))"


@pytest.fixture
def registros():
    """Partida y dos predios propios de la prueba; al terminar se borran."""
    sufijo = uuid.uuid4().hex[:8]
    matricula, codigo, codigo_otro = f"T.{sufijo}", f"T-{sufijo}", f"U-{sufijo}"
    partida = Partida(
        matricula=matricula,
        titular_nombre="Titular de Prueba",
        titular_ci="1234567",
        superficie_m2=Decimal("300.00"),
        direccion="Calle de Prueba N° 1",
        codigo_catastral=codigo,
        fecha_inscripcion=date(2020, 5, 10),
    )
    predios = [
        (
            Predio(
                codigo_catastral=c,
                propietario_nombre="Titular de Prueba",
                propietario_ci="1234567",
                superficie_m2=Decimal("300.00"),
                direccion="Calle de Prueba N° 1",
                distrito="D-10",
            ),
            POLIGONO,
        )
        for c in (codigo, codigo_otro)
    ]
    with SessionLocal() as db:
        DdrrCatastroService(db).cargar_datos_simulados([partida], predios)
        ids = [partida.id, *(p.id for p, _ in predios)]
    yield {"matricula": matricula, "codigo": codigo, "codigo_otro": codigo_otro}
    with SessionLocal() as db:
        db.execute(delete(Bitacora).where(Bitacora.entidad_id.in_(ids)))
        db.execute(delete(Partida).where(Partida.id == ids[0]))
        db.execute(delete(Predio).where(Predio.id.in_(ids[1:])))
        db.commit()


def _documento(usuario_id: uuid.UUID) -> uuid.UUID:
    with SessionLocal() as db:
        documento = Documento(
            tipo=TipoDocumento.folio_real,
            nombre_original="folio.pdf",
            ruta=f"documentos/{uuid.uuid4()}.pdf",
            hash_sha256=uuid.uuid4().hex * 2,
            tamano_bytes=1,
            usuario_id=usuario_id,
        )
        db.add(documento)
        db.commit()
        return documento.id


@pytest.fixture
def documento(limpieza, funcionario, registros):
    """Documento del funcionario; al terminar borra sus alertas, solicitudes y bitácora."""
    documento_id = _documento(funcionario.id)
    yield documento_id
    with SessionLocal() as db:
        solicitudes = select(SolicitudModificacion.id).where(
            SolicitudModificacion.documento_id == documento_id
        )
        db.execute(delete(Bitacora).where(Bitacora.entidad_id.in_(solicitudes)))
        db.execute(delete(Alerta).where(Alerta.documento_id == documento_id))
        db.execute(
            delete(SolicitudModificacion).where(SolicitudModificacion.documento_id == documento_id)
        )
        db.execute(delete(Documento).where(Documento.id == documento_id))
        db.commit()


def _datos(documento_id: uuid.UUID, identificador: str, **cambios: str) -> dict[str, str]:
    datos = {
        "documento_id": str(documento_id),
        "objetivo": "partida",
        "identificador": identificador,
        "campo": "superficie_m2",
        "valor_propuesto": "320,5",
        "motivo": "El testimonio indica otra superficie.",
    }
    return datos | cambios


@pytest.fixture
def solicitud(cliente, documento, registros, h_funcionario) -> dict:
    respuesta = cliente.post(
        URL, headers=h_funcionario, json=_datos(documento, registros["matricula"])
    )
    assert respuesta.status_code == 201, respuesta.text
    return respuesta.json()


def _partida(matricula: str) -> Partida:
    with SessionLocal() as db:
        partida = db.scalars(select(Partida).where(Partida.matricula == matricula)).one()
        return partida


def _alertas(solicitud_id: str) -> list[Alerta]:
    with SessionLocal() as db:
        consulta = (
            select(Alerta)
            .where(Alerta.solicitud_id == uuid.UUID(solicitud_id))
            .order_by(Alerta.created_at)
        )
        return list(db.scalars(consulta))


def _acciones(entidad_id: str) -> list[str]:
    with SessionLocal() as db:
        consulta = select(Bitacora.accion).where(Bitacora.entidad_id == uuid.UUID(entidad_id))
        return list(db.scalars(consulta))


# ---------- Reglas de negocio (servicio) ----------


def test_clasifica_si_el_cambio_afecta_ddrr():
    for campo in CAMPOS[ObjetivoModificacion.partida]:
        assert afecta_ddrr(ObjetivoModificacion.partida, campo)
    assert afecta_ddrr(ObjetivoModificacion.predio, "codigo_catastral")
    assert not afecta_ddrr(ObjetivoModificacion.predio, "direccion")
    assert not afecta_ddrr(ObjetivoModificacion.predio, "superficie_m2")


def test_convierte_y_normaliza_los_valores():
    partida = CAMPOS[ObjetivoModificacion.partida]
    assert convertir(partida["superficie_m2"], " 320,5 ") == Decimal("320.50")
    assert convertir(partida["titular_ci"], "4512367-1a") == "4512367-1A"
    assert convertir(partida["titular_nombre"], "  Ana   Rojas ") == "Ana Rojas"
    assert convertir(partida["fecha_inscripcion"], "2021-03-04") == date(2021, 3, 4)


@pytest.mark.parametrize(
    ("campo", "valor"),
    [
        ("superficie_m2", "-3"),
        ("superficie_m2", "abc"),
        ("titular_ci", "12"),
        ("fecha_inscripcion", "2999-01-01"),
        ("fecha_inscripcion", "04/03/2021"),
        ("codigo_catastral", "con espacios"),
    ],
)
def test_rechaza_valores_invalidos(campo, valor):
    with pytest.raises(ReglaDeNegocio):
        convertir(CAMPOS[ObjetivoModificacion.partida][campo], valor)


# ---------- Solicitar ----------


def test_campos_modificables(cliente, h_funcionario):
    respuesta = cliente.get(f"{URL}/campos", headers=h_funcionario)
    assert respuesta.status_code == 200
    campos = {(c["objetivo"], c["campo"]): c for c in respuesta.json()}
    assert ("partida", "matricula") not in campos
    assert campos[("partida", "titular_ci")]["afecta_ddrr"] is True
    assert campos[("predio", "distrito")]["afecta_ddrr"] is False


def test_funcionario_solicita_y_no_cambia_nada_todavia(solicitud, registros, funcionario):
    assert solicitud["estado"] == "pendiente"
    assert solicitud["valor_actual"] == "300.00"
    assert solicitud["valor_propuesto"] == "320.50"
    assert solicitud["afecta_ddrr"] is True
    assert solicitud["solicitante_id"] == str(funcionario.id)
    assert solicitud["solicitante_nombre"] == "Usuario de Prueba"
    assert solicitud["campo_etiqueta"] == "Superficie (m²)"
    # R-IA-2: el dato de DDRR sigue igual hasta que el encargado apruebe.
    assert _partida(registros["matricula"]).superficie_m2 == Decimal("300.00")
    assert _acciones(solicitud["id"]) == ["modificacion_solicitada"]


def test_solicitar_avisa_a_los_encargados(solicitud):
    [alerta] = _alertas(solicitud["id"])
    assert alerta.tipo == TipoAlerta.modificacion
    assert alerta.estado == EstadoAlerta.nueva
    assert alerta.destinatario_id is None
    assert alerta.valor_documento == "300.00"
    assert alerta.valor_referencia == "320.50"
    assert "afecta datos de DDRR" in alerta.motivo


def test_encargado_ve_el_aviso_entre_los_dirigidos_a_encargados(cliente, solicitud, h_encargado):
    respuesta = cliente.get(
        "/api/v1/alertas",
        headers=h_encargado,
        params={"tipo": "modificacion", "para_encargados": "true", "tamano": 100},
    )
    assert respuesta.status_code == 200
    ids = [a["solicitud_id"] for a in respuesta.json()["items"]]
    assert solicitud["id"] in ids


def test_encargado_no_puede_solicitar(cliente, documento, registros, h_encargado):
    respuesta = cliente.post(
        URL, headers=h_encargado, json=_datos(documento, registros["matricula"])
    )
    assert respuesta.status_code == 403


def test_no_se_solicita_sobre_documento_ajeno(cliente, documento, registros, h_otro_funcionario):
    respuesta = cliente.post(
        URL, headers=h_otro_funcionario, json=_datos(documento, registros["matricula"])
    )
    assert respuesta.status_code == 404


@pytest.mark.parametrize(
    ("cambios", "status", "code"),
    [
        ({"campo": "matricula"}, 422, "regla_de_negocio"),
        ({"valor_propuesto": "300"}, 422, "regla_de_negocio"),
        ({"valor_propuesto": "-1"}, 422, "regla_de_negocio"),
        ({"identificador": "NO-EXISTE"}, 404, "no_encontrado"),
        ({"motivo": "corto"}, 422, "datos_invalidos"),
    ],
)
def test_solicitudes_invalidas(cliente, documento, registros, h_funcionario, cambios, status, code):
    datos = _datos(documento, registros["matricula"]) | cambios
    respuesta = cliente.post(URL, headers=h_funcionario, json=datos)
    assert respuesta.status_code == status, respuesta.text
    assert respuesta.json()["code"] == code


def test_no_hay_dos_pendientes_para_el_mismo_dato(
    cliente, solicitud, documento, registros, h_funcionario
):
    datos = _datos(documento, registros["matricula"], valor_propuesto="310")
    respuesta = cliente.post(URL, headers=h_funcionario, json=datos)
    assert respuesta.status_code == 409
    assert respuesta.json()["code"] == "solicitud_duplicada"


def test_cambio_en_predio_que_no_afecta_ddrr(cliente, documento, registros, h_funcionario):
    datos = _datos(
        documento,
        registros["codigo"],
        objetivo="predio",
        campo="direccion",
        valor_propuesto="Calle Nueva N° 2",
    )
    respuesta = cliente.post(URL, headers=h_funcionario, json=datos)
    assert respuesta.status_code == 201
    assert respuesta.json()["afecta_ddrr"] is False


# ---------- Consultar ----------


def test_funcionario_solo_ve_sus_solicitudes(cliente, solicitud, h_funcionario, h_otro_funcionario):
    ajena = cliente.get(f"{URL}/{solicitud['id']}", headers=h_otro_funcionario)
    assert ajena.status_code == 404
    lista = cliente.get(URL, headers=h_otro_funcionario).json()
    assert solicitud["id"] not in [s["id"] for s in lista["items"]]
    propia = cliente.get(f"{URL}/{solicitud['id']}", headers=h_funcionario)
    assert propia.status_code == 200


def test_encargado_lista_pendientes(cliente, solicitud, h_encargado):
    respuesta = cliente.get(URL, headers=h_encargado, params={"estado": "pendiente", "tamano": 100})
    assert respuesta.status_code == 200
    cuerpo = respuesta.json()
    assert solicitud["id"] in [s["id"] for s in cuerpo["items"]]
    assert all(s["estado"] == "pendiente" for s in cuerpo["items"])


# ---------- Aprobar y rechazar ----------


def test_funcionario_no_puede_resolver(cliente, solicitud, h_funcionario):
    aprobar = cliente.post(f"{URL}/{solicitud['id']}/aprobar", headers=h_funcionario, json={})
    rechazar = cliente.post(
        f"{URL}/{solicitud['id']}/rechazar",
        headers=h_funcionario,
        json={"observacion": "No corresponde."},
    )
    assert aprobar.status_code == 403
    assert rechazar.status_code == 403


def test_aprobar_aplica_el_cambio_avisa_y_registra(
    cliente, solicitud, registros, encargado, funcionario, h_encargado
):
    respuesta = cliente.post(
        f"{URL}/{solicitud['id']}/aprobar",
        headers=h_encargado,
        json={"observacion": "Coincide con el testimonio."},
    )
    assert respuesta.status_code == 200, respuesta.text
    cuerpo = respuesta.json()
    assert cuerpo["estado"] == "aprobada"
    assert cuerpo["resuelta_por_nombre"] == "Usuario de Prueba"
    assert cuerpo["resuelta_en"] is not None
    assert cuerpo["observacion"] == "Coincide con el testimonio."

    partida = _partida(registros["matricula"])
    assert partida.superficie_m2 == Decimal("320.50")

    aviso_encargados, aviso_funcionario = _alertas(solicitud["id"])
    # El pendiente de los encargados se cierra solo.
    assert aviso_encargados.estado == EstadoAlerta.leida
    assert aviso_funcionario.destinatario_id == funcionario.id
    assert aviso_funcionario.estado == EstadoAlerta.nueva
    assert "aprobada" in aviso_funcionario.motivo

    assert sorted(_acciones(solicitud["id"])) == [
        "modificacion_aprobada",
        "modificacion_solicitada",
    ]
    assert "partida_modificada" in _acciones(str(partida.id))


def test_no_se_resuelve_dos_veces(cliente, solicitud, h_encargado):
    url = f"{URL}/{solicitud['id']}"
    assert cliente.post(f"{url}/aprobar", headers=h_encargado, json={}).status_code == 200
    otra = cliente.post(f"{url}/rechazar", headers=h_encargado, json={"observacion": "Tarde."})
    assert otra.status_code == 409
    assert otra.json()["code"] == "solicitud_resuelta"


def test_rechazar_exige_observacion(cliente, solicitud, h_encargado):
    respuesta = cliente.post(f"{URL}/{solicitud['id']}/rechazar", headers=h_encargado, json={})
    assert respuesta.status_code == 422
    assert respuesta.json()["code"] == "datos_invalidos"


def test_rechazar_no_cambia_el_dato_y_avisa(
    cliente, solicitud, registros, funcionario, h_encargado, h_funcionario
):
    respuesta = cliente.post(
        f"{URL}/{solicitud['id']}/rechazar",
        headers=h_encargado,
        json={"observacion": "El testimonio no es legible."},
    )
    assert respuesta.status_code == 200
    assert respuesta.json()["estado"] == "rechazada"
    assert _partida(registros["matricula"]).superficie_m2 == Decimal("300.00")

    # El funcionario recibe el aviso con la observación.
    avisos = cliente.get(
        "/api/v1/alertas", headers=h_funcionario, params={"tipo": "modificacion"}
    ).json()["items"]
    [aviso] = [a for a in avisos if a["solicitud_id"] == solicitud["id"]]
    assert aviso["destinatario_id"] == str(funcionario.id)
    assert "rechazada" in aviso["motivo"]
    assert "no es legible" in aviso["motivo"]
    assert "modificacion_rechazada" in _acciones(solicitud["id"])


def test_no_aprueba_si_el_dato_cambio_desde_la_solicitud(
    cliente, solicitud, registros, h_encargado
):
    with SessionLocal() as db:
        partida = db.scalars(
            select(Partida).where(Partida.matricula == registros["matricula"])
        ).one()
        partida.superficie_m2 = Decimal("299.00")
        db.commit()

    respuesta = cliente.post(f"{URL}/{solicitud['id']}/aprobar", headers=h_encargado, json={})
    assert respuesta.status_code == 409
    assert respuesta.json()["code"] == "dato_desactualizado"
    # Nada a medias: sigue pendiente y el dato no se tocó.
    actual = cliente.get(f"{URL}/{solicitud['id']}", headers=h_encargado).json()
    assert actual["estado"] == "pendiente"
    assert _partida(registros["matricula"]).superficie_m2 == Decimal("299.00")
    assert _acciones(solicitud["id"]) == ["modificacion_solicitada"]


def test_no_aprueba_un_codigo_catastral_repetido(
    cliente, documento, registros, h_funcionario, h_encargado
):
    datos = _datos(
        documento,
        registros["codigo"],
        objetivo="predio",
        campo="codigo_catastral",
        valor_propuesto=registros["codigo_otro"],
    )
    creada = cliente.post(URL, headers=h_funcionario, json=datos).json()
    assert creada["afecta_ddrr"] is True

    respuesta = cliente.post(f"{URL}/{creada['id']}/aprobar", headers=h_encargado, json={})
    assert respuesta.status_code == 409
    estado = cliente.get(f"{URL}/{creada['id']}", headers=h_encargado).json()["estado"]
    assert estado == EstadoSolicitud.pendiente


def test_solicitud_inexistente(cliente, h_encargado):
    respuesta = cliente.post(f"{URL}/{uuid.uuid4()}/aprobar", headers=h_encargado, json={})
    assert respuesta.status_code == 404
