import uuid
from functools import lru_cache

import redis

from app.core.config import get_settings
from app.core.errors import ServicioNoDisponible


@lru_cache
def _cliente() -> redis.Redis:
    return redis.Redis.from_url(
        get_settings().redis_url,
        decode_responses=True,
        socket_connect_timeout=2,
        socket_timeout=2,
    )


def _ttl() -> int:
    return get_settings().inactivity_minutes * 60


def _clave(usuario_id: uuid.UUID) -> str:
    # El prefijo evita chocar con las claves que usa la cola de ARQ en el mismo Redis.
    return f"sesion:actividad:{usuario_id}"


def marcar_actividad(usuario_id: uuid.UUID) -> None:
    """Abre la sesión (o reinicia su cuenta regresiva)."""
    try:
        _cliente().set(_clave(usuario_id), "1", ex=_ttl())
    except redis.RedisError:
        raise ServicioNoDisponible() from None


def renovar_actividad(usuario_id: uuid.UUID) -> bool:
    """True si la sesión seguía activa (y la renueva). False si ya expiró."""
    try:
        return _cliente().getex(_clave(usuario_id), ex=_ttl()) is not None
    except redis.RedisError:
        raise ServicioNoDisponible() from None


def cerrar_sesion(usuario_id: uuid.UUID) -> None:
    try:
        _cliente().delete(_clave(usuario_id))
    except redis.RedisError:
        raise ServicioNoDisponible() from None


def sesiones_activas() -> dict[uuid.UUID, int]:
    """Usuarios con sesión abierta y los segundos que les quedan antes de expirar.

    Solo lee: no renueva ninguna sesión. Usa SCAN para no bloquear Redis.
    """
    prefijo = _clave(uuid.UUID(int=0)).removesuffix(str(uuid.UUID(int=0)))
    try:
        cliente = _cliente()
        claves = list(cliente.scan_iter(match=f"{prefijo}*", count=500))
        if not claves:
            return {}
        tuberia = cliente.pipeline(transaction=False)
        for clave in claves:
            tuberia.ttl(clave)
        restantes = tuberia.execute()
    except redis.RedisError:
        raise ServicioNoDisponible() from None

    activas: dict[uuid.UUID, int] = {}
    for clave, restante in zip(claves, restantes, strict=True):
        try:
            usuario_id = uuid.UUID(clave.removeprefix(prefijo))
        except ValueError:
            continue
        if restante > 0:  # -2: expiró entre SCAN y TTL
            activas[usuario_id] = restante
    return activas


def segundos_de_sesion() -> int:
    """Duración total de la cuenta regresiva de inactividad."""
    return _ttl()
