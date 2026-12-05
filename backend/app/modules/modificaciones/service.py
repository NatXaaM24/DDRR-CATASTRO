import re
import uuid
from dataclasses import dataclass
from datetime import UTC, date, datetime
from decimal import Decimal, InvalidOperation

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import (
    DatoDesactualizado,
    ErrorApp,
    NoEncontrado,
    ReglaDeNegocio,
    SolicitudDuplicada,
    SolicitudResuelta,
)
from app.modules.alertas.service import AlertaService
from app.modules.bitacora.service import BitacoraService
from app.modules.ddrr_catastro.models import Partida, Predio
from app.modules.ddrr_catastro.service import DdrrCatastroService
from app.modules.documentos.service import DocumentoService
from app.modules.funcionarios.models import Rol, Usuario
from app.modules.modificaciones.models import (
    EstadoSolicitud,
    ObjetivoModificacion,
    SolicitudModificacion,
)
from app.modules.modificaciones.repository import FilaSolicitud, SolicitudRepository
from app.modules.modificaciones.schemas import (
    CampoModificable,
    SolicitudCrear,
    SolicitudSalida,
    TipoValor,
)

INDICE_PENDIENTE = "uq_solicitudes_modificacion_pendiente"
SUPERFICIE_MAXIMA = Decimal("9999999999.99")  # Numeric(12, 2)
PATRON_CI = re.compile(r"^\d{5,10}(-[0-9A-Z]{1,3})?$")
PATRON_CODIGO = re.compile(r"^[A-Za-z0-9][A-Za-z0-9.\-]{0,29}$")


@dataclass(frozen=True)
class _Campo:
    etiqueta: str
    tipo: TipoValor
    largo: int = 300


# Datos que se pueden pedir cambiar. Las matrículas y las geometrías no se tocan.
CAMPOS: dict[ObjetivoModificacion, dict[str, _Campo]] = {
    ObjetivoModificacion.partida: {
        "titular_nombre": _Campo("Titular", "texto", 200),
        "titular_ci": _Campo("CI del titular", "ci"),
        "superficie_m2": _Campo("Superficie (m²)", "decimal"),
        "direccion": _Campo("Dirección", "texto", 300),
        "codigo_catastral": _Campo("Código catastral", "codigo"),
        "fecha_inscripcion": _Campo("Fecha de inscripción", "fecha"),
    },
    ObjetivoModificacion.predio: {
        "propietario_nombre": _Campo("Propietario", "texto", 200),
        "propietario_ci": _Campo("CI del propietario", "ci"),
        "superficie_m2": _Campo("Superficie (m²)", "decimal"),
        "direccion": _Campo("Dirección", "texto", 300),
        "distrito": _Campo("Distrito", "texto", 50),
        "codigo_catastral": _Campo("Código catastral", "codigo"),
    },
}

NOMBRES_OBJETIVO = {
    ObjetivoModificacion.partida: "la partida",
    ObjetivoModificacion.predio: "el predio",
}

ACCION_REGISTRO_MODIFICADO = {
    ObjetivoModificacion.partida: "partida_modificada",
    ObjetivoModificacion.predio: "predio_modificado",
}

MODELOS: dict[ObjetivoModificacion, type[Partida] | type[Predio]] = {
    ObjetivoModificacion.partida: Partida,
    ObjetivoModificacion.predio: Predio,
}


def afecta_ddrr(objetivo: ObjetivoModificacion, campo: str) -> bool:
    """T-7.2 (R-IA-2): todo dato de una partida es de DDRR. En un predio, solo el
    código catastral, porque es lo que enlaza las partidas con Catastro."""
    return objetivo == ObjetivoModificacion.partida or campo == "codigo_catastral"


def _campo(objetivo: ObjetivoModificacion, campo: str) -> _Campo:
    definicion = CAMPOS[objetivo].get(campo)
    if definicion is None:
        raise ReglaDeNegocio("Ese dato no se puede modificar.")
    return definicion


def texto_de(valor: object) -> str:
    """Forma única en que se guarda y compara un valor como texto."""
    if isinstance(valor, Decimal):
        return f"{valor:.2f}"
    if isinstance(valor, date):
        return valor.isoformat()
    return str(valor)


def convertir(definicion: _Campo, texto: str) -> object:
    """Valida y convierte el valor propuesto al tipo de la columna."""
    limpio = " ".join(texto.split())
    match definicion.tipo:
        case "texto":
            if not limpio or len(limpio) > definicion.largo:
                raise ReglaDeNegocio(
                    f"{definicion.etiqueta}: entre 1 y {definicion.largo} caracteres."
                )
            return limpio
        case "ci":
            limpio = limpio.upper()
            if not PATRON_CI.fullmatch(limpio):
                raise ReglaDeNegocio(
                    f"{definicion.etiqueta}: de 5 a 10 dígitos, con extensión "
                    "opcional (p. ej. 4512367-1A)."
                )
            return limpio
        case "codigo":
            if not PATRON_CODIGO.fullmatch(limpio):
                raise ReglaDeNegocio(
                    f"{definicion.etiqueta}: hasta 30 letras, números, puntos o guiones."
                )
            return limpio
        case "decimal":
            try:
                numero = Decimal(limpio.replace(",", "."))
            except InvalidOperation as exc:
                raise ReglaDeNegocio(f"{definicion.etiqueta}: escribe un número.") from exc
            if not numero.is_finite() or numero <= 0 or numero > SUPERFICIE_MAXIMA:
                raise ReglaDeNegocio(f"{definicion.etiqueta}: debe ser un número positivo.")
            return numero.quantize(Decimal("0.01"))
        case "fecha":
            try:
                fecha = date.fromisoformat(limpio)
            except ValueError as exc:
                raise ReglaDeNegocio(f"{definicion.etiqueta}: usa el formato AAAA-MM-DD.") from exc
            if fecha > date.today() or fecha.year < 1900:
                raise ReglaDeNegocio(f"{definicion.etiqueta}: fecha fuera de rango.")
            return fecha


def _salida(fila: FilaSolicitud) -> SolicitudSalida:
    solicitud, documento_nombre, solicitante_nombre, resuelta_por_nombre = fila
    definicion = CAMPOS[solicitud.objetivo].get(solicitud.campo)
    return SolicitudSalida(
        id=solicitud.id,
        documento_id=solicitud.documento_id,
        documento_nombre=documento_nombre,
        solicitante_id=solicitud.solicitante_id,
        solicitante_nombre=solicitante_nombre,
        objetivo=solicitud.objetivo,
        identificador=solicitud.identificador,
        campo=solicitud.campo,
        campo_etiqueta=definicion.etiqueta if definicion else solicitud.campo,
        valor_actual=solicitud.valor_actual,
        valor_propuesto=solicitud.valor_propuesto,
        motivo=solicitud.motivo,
        afecta_ddrr=solicitud.afecta_ddrr,
        estado=solicitud.estado,
        resuelta_por_nombre=resuelta_por_nombre,
        resuelta_en=solicitud.resuelta_en,
        observacion=solicitud.observacion,
        created_at=solicitud.created_at,
    )


def _es_pendiente_duplicada(exc: IntegrityError) -> bool:
    diag = getattr(exc.orig, "diag", None)
    return getattr(diag, "constraint_name", None) == INDICE_PENDIENTE


class ModificacionService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = SolicitudRepository(db)
        self.bitacora = BitacoraService(db)
        self.alertas = AlertaService(db)
        self.ddrr = DdrrCatastroService(db)
        self.documentos = DocumentoService(db)

    @staticmethod
    def campos() -> list[CampoModificable]:
        return [
            CampoModificable(
                objetivo=objetivo,
                campo=campo,
                etiqueta=definicion.etiqueta,
                tipo=definicion.tipo,
                afecta_ddrr=afecta_ddrr(objetivo, campo),
            )
            for objetivo, campos in CAMPOS.items()
            for campo, definicion in campos.items()
        ]

    # ---------- Solicitar ----------

    def solicitar(self, datos: SolicitudCrear, usuario: Usuario) -> SolicitudSalida:
        """El funcionario pide cambiar un dato a partir de un documento suyo.
        Nada cambia en DDRR ni en Catastro hasta que el encargado apruebe (R-IA-2)."""
        documento = self.documentos.obtener(datos.documento_id, usuario)
        definicion = _campo(datos.objetivo, datos.campo)
        identificador = datos.identificador.strip()
        registro: Partida | Predio = (
            self.ddrr.partida_para_modificar(identificador)
            if datos.objetivo == ObjetivoModificacion.partida
            else self.ddrr.predio_para_modificar(identificador)
        )

        valor_actual = texto_de(getattr(registro, datos.campo))
        valor_propuesto = texto_de(convertir(definicion, datos.valor_propuesto))
        if valor_propuesto == valor_actual:
            raise ReglaDeNegocio("El valor propuesto es igual al actual.")
        # Aviso temprano; el índice único parcial cubre las solicitudes simultáneas.
        if self.repo.existe_pendiente(datos.objetivo, registro.id, datos.campo):
            raise SolicitudDuplicada()

        clasificacion = afecta_ddrr(datos.objetivo, datos.campo)
        motivo = " ".join(datos.motivo.split())
        try:
            solicitud = self.repo.crear(
                SolicitudModificacion(
                    documento_id=documento.id,
                    solicitante_id=usuario.id,
                    objetivo=datos.objetivo,
                    registro_id=registro.id,
                    identificador=identificador,
                    campo=datos.campo,
                    valor_actual=valor_actual,
                    valor_propuesto=valor_propuesto,
                    motivo=motivo,
                    afecta_ddrr=clasificacion,
                )
            )
            # T-7.5: aviso a los encargados (sin destinatario).
            self.alertas.crear_por_modificacion(
                documento_id=documento.id,
                solicitud_id=solicitud.id,
                destinatario_id=None,
                campo=datos.campo,
                valor_actual=valor_actual,
                valor_propuesto=valor_propuesto,
                motivo=(
                    f"{usuario.nombre_completo} pide cambiar «{definicion.etiqueta}» de "
                    f"{NOMBRES_OBJETIVO[datos.objetivo]} {identificador}"
                    f"{' (afecta datos de DDRR)' if clasificacion else ''}. Motivo: {motivo}"
                ),
            )
            # R-SEG-9: sin valores (pueden ser datos personales), solo qué dato.
            self.bitacora.registrar(
                "modificacion_solicitada",
                "solicitud_modificacion",
                usuario_id=usuario.id,
                entidad_id=solicitud.id,
                detalle={
                    "objetivo": datos.objetivo.value,
                    "campo": datos.campo,
                    "afecta_ddrr": clasificacion,
                },
            )
            self.db.commit()
        except IntegrityError as exc:
            self.db.rollback()
            if _es_pendiente_duplicada(exc):
                raise SolicitudDuplicada() from exc
            raise
        return self._obtener_salida(solicitud.id)

    # ---------- Consultar ----------

    def listar(
        self,
        usuario: Usuario,
        *,
        estado: EstadoSolicitud | None = None,
        documento_id: uuid.UUID | None = None,
        pagina: int = 1,
        tamano: int = 20,
    ) -> tuple[list[SolicitudSalida], int]:
        """El funcionario solo ve sus solicitudes; el encargado ve todas."""
        filas, total = self.repo.listar(
            solicitante_id=None if usuario.rol == Rol.encargado else usuario.id,
            estado=estado,
            documento_id=documento_id,
            limite=tamano,
            offset=(pagina - 1) * tamano,
        )
        return [_salida(f) for f in filas], total

    def obtener(self, solicitud_id: uuid.UUID, usuario: Usuario) -> SolicitudSalida:
        fila = self.repo.obtener_con_nombres(solicitud_id)
        # 404 y no 403 con solicitudes ajenas, para no revelar que existen.
        if fila is None or (usuario.rol != Rol.encargado and fila[0].solicitante_id != usuario.id):
            raise NoEncontrado("No se encontró la solicitud.")
        return _salida(fila)

    # ---------- Resolver (solo encargado) ----------

    def aprobar(
        self, solicitud_id: uuid.UUID, encargado: Usuario, observacion: str | None = None
    ) -> SolicitudSalida:
        """T-7.4: aplica el cambio, resuelve la solicitud, avisa y registra en la
        bitácora en una sola transacción: o se hace todo o nada."""
        try:
            solicitud = self._pendiente(solicitud_id)
            definicion = _campo(solicitud.objetivo, solicitud.campo)
            registro = self.ddrr.bloquear_registro(
                MODELOS[solicitud.objetivo], solicitud.registro_id
            )
            if texto_de(getattr(registro, solicitud.campo)) != solicitud.valor_actual:
                raise DatoDesactualizado()

            self.ddrr.actualizar_campo(
                registro, solicitud.campo, convertir(definicion, solicitud.valor_propuesto)
            )
            self._resolver(
                solicitud,
                encargado,
                EstadoSolicitud.aprobada,
                observacion,
                aviso=f"Tu solicitud para cambiar «{definicion.etiqueta}» de "
                f"{NOMBRES_OBJETIVO[solicitud.objetivo]} {solicitud.identificador} fue "
                "aprobada y el cambio ya se aplicó.",
            )
            self.bitacora.registrar(
                ACCION_REGISTRO_MODIFICADO[solicitud.objetivo],
                solicitud.objetivo.value,
                usuario_id=encargado.id,
                entidad_id=solicitud.registro_id,
                detalle={"campo": solicitud.campo, "solicitud_id": str(solicitud.id)},
            )
            self.db.commit()
        except ErrorApp, IntegrityError:
            self.db.rollback()
            raise
        return self._obtener_salida(solicitud.id)

    def rechazar(
        self, solicitud_id: uuid.UUID, encargado: Usuario, observacion: str
    ) -> SolicitudSalida:
        try:
            solicitud = self._pendiente(solicitud_id)
            definicion = _campo(solicitud.objetivo, solicitud.campo)
            self._resolver(
                solicitud,
                encargado,
                EstadoSolicitud.rechazada,
                observacion,
                aviso=f"Tu solicitud para cambiar «{definicion.etiqueta}» de "
                f"{NOMBRES_OBJETIVO[solicitud.objetivo]} {solicitud.identificador} fue "
                "rechazada.",
            )
            self.db.commit()
        except ErrorApp:
            self.db.rollback()
            raise
        return self._obtener_salida(solicitud.id)

    def _pendiente(self, solicitud_id: uuid.UUID) -> SolicitudModificacion:
        solicitud = self.repo.obtener_para_actualizar(solicitud_id)
        if solicitud is None:
            raise NoEncontrado("No se encontró la solicitud.")
        if solicitud.estado != EstadoSolicitud.pendiente:
            raise SolicitudResuelta()
        return solicitud

    def _resolver(
        self,
        solicitud: SolicitudModificacion,
        encargado: Usuario,
        estado: EstadoSolicitud,
        observacion: str | None,
        *,
        aviso: str,
    ) -> None:
        """Cierra la solicitud, avisa al funcionario (T-7.5), retira el pendiente de
        los encargados y lo registra en la bitácora. NO hace commit."""
        nota = " ".join(observacion.split()) if observacion else None
        self.repo.resolver(
            solicitud,
            estado=estado,
            resuelta_por_id=encargado.id,
            cuando=datetime.now(UTC),
            observacion=nota or None,
        )
        self.alertas.crear_por_modificacion(
            documento_id=solicitud.documento_id,
            solicitud_id=solicitud.id,
            destinatario_id=solicitud.solicitante_id,
            campo=solicitud.campo,
            valor_actual=solicitud.valor_actual,
            valor_propuesto=solicitud.valor_propuesto,
            motivo=f"{aviso} Observación: {nota}" if nota else aviso,
        )
        self.alertas.cerrar_avisos_de_solicitud(solicitud.id)
        self.bitacora.registrar(
            f"modificacion_{estado.value}",
            "solicitud_modificacion",
            usuario_id=encargado.id,
            entidad_id=solicitud.id,
            detalle={"objetivo": solicitud.objetivo.value, "campo": solicitud.campo},
        )

    def _obtener_salida(self, solicitud_id: uuid.UUID) -> SolicitudSalida:
        fila = self.repo.obtener_con_nombres(solicitud_id)
        if fila is None:
            raise NoEncontrado("No se encontró la solicitud.")
        return _salida(fila)
