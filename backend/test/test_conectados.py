from datetime import UTC, datetime, timedelta

from app.core import sesion

URL = "/api/v1/funcionarios/conectados"


def _ids(respuesta) -> set[str]:
    return {c["id"] for c in respuesta.json()["items"]}


def test_lista_a_los_que_tienen_sesion_abierta(cliente, h_encargado, encargado, funcionario):
    sesion.marcar_actividad(funcionario.id)
    r = cliente.get(URL, headers=h_encargado, params={"tamano": 100})
    assert r.status_code == 200
    assert {str(encargado.id), str(funcionario.id)} <= _ids(r)

    fila = next(c for c in r.json()["items"] if c["id"] == str(funcionario.id))
    assert fila["username"] == funcionario.username
    assert "password_hash" not in fila
    ultima = datetime.fromisoformat(fila["ultima_actividad"])
    assert datetime.now(UTC) - ultima < timedelta(minutes=1)


def test_no_lista_sesiones_cerradas(cliente, h_encargado, funcionario):
    sesion.marcar_actividad(funcionario.id)
    sesion.cerrar_sesion(funcionario.id)
    r = cliente.get(URL, headers=h_encargado, params={"tamano": 100})
    assert str(funcionario.id) not in _ids(r)


def test_no_lista_usuarios_desactivados(cliente, h_encargado, funcionario):
    sesion.marcar_actividad(funcionario.id)
    cliente.delete(f"/api/v1/funcionarios/{funcionario.id}", headers=h_encargado)
    r = cliente.get(URL, headers=h_encargado, params={"tamano": 100})
    assert str(funcionario.id) not in _ids(r)


def test_consultar_no_renueva_la_sesion_de_otros(cliente, h_encargado, funcionario):
    sesion.marcar_actividad(funcionario.id)
    clave = f"sesion:actividad:{funcionario.id}"
    sesion._cliente().expire(clave, 30)
    cliente.get(URL, headers=h_encargado)
    assert sesion._cliente().ttl(clave) <= 30


def test_solo_encargado(cliente, h_funcionario):
    r = cliente.get(URL, headers=h_funcionario)
    assert r.status_code == 403
