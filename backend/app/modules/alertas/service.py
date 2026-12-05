import uuid
from datetime import UTC, datetime

from sqlalchemy.orm import Session

from app.core.errors import NoEncontrado
from app.modules.alertas.models import Alerta, EstadoAlerta, TipoAlerta
from app.modules.alertas.repository import AlertaRepository
from app.modules.alertas.schemas import (
    ConteoEstado,
    ConteoTipo,
    DiscrepanciaEntrada,
    ResumenAlertas,
    ResumenDocumento,
)
from app.modules.funcionarios.models import Rol, Usuario


class AlertaService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = AlertaRepository(db)

    def crear_desde_discrepancias(
        self,
        documento_id: uuid.UUID,
        discrepancias: list[DiscrepanciaEntrada],
        *,
        destinatario_id: uuid.UUID | None,
    ) -> list[Alerta]:
        """Crea una alerta por discrepancia. NO hace commit: lo confirma quien llama
        (la revisión), para que alertas y resultado queden en la misma transacción."""
        alertas = [
            Alerta(
                tipo=TipoAlerta.discrepancia,
                documento_id=documento_id,
                destinatario_id=destinatario_id,
                campo=d.campo,
                valor_documento=d.valor_documento,
                valor_referencia=d.valor_referencia,
                motivo=d.motivo,
            )
            for d in discrepancias
        ]
        return self.repo.crear_varias(alertas)

    def crear_por_modificacion(
        self,
        *,
        documento_id: uuid.UUID,
        solicitud_id: uuid.UUID,
        destinatario_id: uuid.UUID | None,
        campo: str,
        valor_actual: str,
        valor_propuesto: str,
        motivo: str,
    ) -> Alerta:
        """Aviso de una solicitud de cambio (T-7.5). Sin destinatario es para los
        encargados. NO hace commit: va en la transacción de la solicitud."""
        alerta = Alerta(
            tipo=TipoAlerta.modificacion,
            documento_id=documento_id,
            solicitud_id=solicitud_id,
            destinatario_id=destinatario_id,
            campo=campo,
            valor_documento=valor_actual,
            valor_referencia=valor_propuesto,
            motivo=motivo,
        )
        return self.repo.crear_varias([alerta])[0]

    def cerrar_avisos_de_solicitud(self, solicitud_id: uuid.UUID) -> int:
        """Marca leídos los avisos a los encargados de una solicitud ya resuelta:
        dejan de estar pendientes. NO hace commit."""
        return self.repo.marcar_todas_leidas(
            destinatario_id=None,
            tipo=TipoAlerta.modificacion,
            cuando=datetime.now(UTC),
            para_encargados=True,
            solicitud_id=solicitud_id,
        )

    @staticmethod
    def _filtro_destinatario(usuario: Usuario) -> uuid.UUID | None:
        """El funcionario solo ve las suyas; el encargado ve todas."""
        return None if usuario.rol == Rol.encargado else usuario.id

    def listar(
        self,
        usuario: Usuario,
        *,
        estado: EstadoAlerta | None = None,
        tipo: TipoAlerta | None = None,
        documento_id: uuid.UUID | None = None,
        para_encargados: bool = False,
        pagina: int = 1,
        tamano: int = 20,
    ) -> tuple[list[Alerta], int]:
        """`para_encargados`: solo las dirigidas a los encargados (sin destinatario);
        el encargado la usa para no ver los avisos enviados a cada funcionario."""
        return self.repo.listar(
            destinatario_id=self._filtro_destinatario(usuario),
            estado=estado,
            tipo=tipo,
            documento_id=documento_id,
            para_encargados=para_encargados and usuario.rol == Rol.encargado,
            limite=tamano,
            offset=(pagina - 1) * tamano,
        )

    def marcar_leida(self, alerta_id: uuid.UUID, usuario: Usuario) -> Alerta:
        alerta = self.repo.obtener_por_id(alerta_id)
        # 404 y no 403 con alertas ajenas, para no revelar que existen.
        if alerta is None or (
            usuario.rol != Rol.encargado and alerta.destinatario_id != usuario.id
        ):
            raise NoEncontrado("No se encontró la alerta.")
        if alerta.estado == EstadoAlerta.nueva:
            self.repo.marcar_leida(alerta, datetime.now(UTC))
            self.db.commit()
        return alerta

    def marcar_todas_leidas(
        self,
        usuario: Usuario,
        *,
        tipo: TipoAlerta | None = None,
        para_encargados: bool = False,
    ) -> int:
        cantidad = self.repo.marcar_todas_leidas(
            destinatario_id=self._filtro_destinatario(usuario),
            tipo=tipo,
            cuando=datetime.now(UTC),
            para_encargados=para_encargados and usuario.rol == Rol.encargado,
        )
        self.db.commit()
        return cantidad

    def resumen(self) -> ResumenAlertas:
        """Totales por estado y por tipo; incluye en cero los que no tienen alertas."""
        por_estado = dict(self.repo.contar_por_estado())
        por_tipo = dict(self.repo.contar_por_tipo())
        return ResumenAlertas(
            total=sum(por_estado.values()),
            por_estado=[ConteoEstado(estado=e, total=por_estado.get(e, 0)) for e in EstadoAlerta],
            por_tipo=[ConteoTipo(tipo=t, total=por_tipo.get(t, 0)) for t in TipoAlerta],
        )

    def resumen_por_documento(
        self, *, pagina: int = 1, tamano: int = 20
    ) -> tuple[list[ResumenDocumento], int]:
        filas, total = self.repo.contar_por_documento(limite=tamano, offset=(pagina - 1) * tamano)
        return [
            ResumenDocumento(documento_id=d, nombre_original=n, total=t, nuevas=nu)
            for d, n, t, nu in filas
        ], total
