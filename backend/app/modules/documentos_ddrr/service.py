import io
import json
import uuid
from datetime import UTC
from decimal import Decimal
from html import escape

import pymupdf
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import DocumentoDdrrDuplicado, NoEncontrado, ReglaDeNegocio
from app.modules.bitacora.service import BitacoraService
from app.modules.ddrr_catastro.service import DdrrCatastroService
from app.modules.documentos_ddrr.models import DocumentoDdrr
from app.modules.documentos_ddrr.repository import DocumentoDdrrRepository
from app.modules.documentos_ddrr.schemas import (
    CatastroExportado,
    Colindancias,
    DocumentoDdrrEntrada,
    DocumentoDdrrExportado,
    DocumentoDdrrSalida,
    InmuebleExportado,
)
from app.modules.funcionarios.models import Usuario

INDICE_NUMERO = "uq_documentos_ddrr_numero_documento"


def _columnas(datos: DocumentoDdrrEntrada) -> dict[str, object]:
    """Los datos del formulario tal como se guardan (colindancias en columnas)."""
    valores = datos.model_dump(exclude={"colindancias"})
    for lado, texto in datos.colindancias.model_dump().items():
        valores[f"colindancia_{lado}"] = texto
    return valores


def a_salida(documento: DocumentoDdrr) -> DocumentoDdrrSalida:
    return DocumentoDdrrSalida(
        id=documento.id,
        numero_documento=documento.numero_documento,
        numero_tramite=documento.numero_tramite,
        matricula=documento.matricula,
        superficie_m2=documento.superficie_m2,
        superficie_restante_m2=documento.superficie_restante_m2,
        ubicacion=documento.ubicacion,
        denominacion=documento.denominacion,
        colindancias=Colindancias(
            norte=documento.colindancia_norte,
            sur=documento.colindancia_sur,
            este=documento.colindancia_este,
            oeste=documento.colindancia_oeste,
        ),
        catastro_nombre=documento.catastro_nombre,
        propietarios=documento.propietarios,
        restricciones=documento.restricciones,
        tramites_pendientes=documento.tramites_pendientes,
        fecha_registro=documento.fecha_registro,
        registrado_por_id=documento.registrado_por_id,
        actualizado_por_id=documento.actualizado_por_id,
        created_at=documento.created_at,
        updated_at=documento.updated_at,
    )


def _es_numero_duplicado(exc: IntegrityError) -> bool:
    diag = getattr(exc.orig, "diag", None)
    return getattr(diag, "constraint_name", None) == INDICE_NUMERO


class DocumentoDdrrService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = DocumentoDdrrRepository(db)
        self.bitacora = BitacoraService(db)
        self.ddrr = DdrrCatastroService(db)

    def _validar(self, datos: DocumentoDdrrEntrada, *, excepto: uuid.UUID | None = None) -> None:
        if not self.ddrr.existe_partida(datos.matricula):
            raise ReglaDeNegocio("La matrícula no está inscrita en DDRR.")
        # Aviso temprano; la restricción UNIQUE cubre los registros simultáneos.
        if self.repo.existe_numero(datos.numero_documento, excepto=excepto):
            raise DocumentoDdrrDuplicado()

    def registrar(self, datos: DocumentoDdrrEntrada, encargado: Usuario) -> DocumentoDdrrSalida:
        self._validar(datos)
        try:
            documento = self.repo.crear(
                DocumentoDdrr(**_columnas(datos), registrado_por_id=encargado.id)
            )
            # R-SEG-9: sin nombres ni datos del inmueble, solo que se registró.
            self.bitacora.registrar(
                "documento_ddrr_registrado",
                "documento_ddrr",
                usuario_id=encargado.id,
                entidad_id=documento.id,
            )
            self.db.commit()
        except IntegrityError as exc:
            self.db.rollback()
            if _es_numero_duplicado(exc):
                raise DocumentoDdrrDuplicado() from exc
            raise
        # fecha_registro y las marcas de tiempo las pone la base de datos.
        self.db.refresh(documento)
        return a_salida(documento)

    def editar(
        self, documento_id: uuid.UUID, datos: DocumentoDdrrEntrada, encargado: Usuario
    ) -> DocumentoDdrrSalida:
        documento = self._obtener(documento_id)
        self._validar(datos, excepto=documento.id)
        cambios = {
            campo: valor
            for campo, valor in _columnas(datos).items()
            if getattr(documento, campo) != valor
        }
        if not cambios:
            return a_salida(documento)
        try:
            for campo, valor in cambios.items():
                setattr(documento, campo, valor)
            documento.actualizado_por_id = encargado.id
            self.repo.guardar()
            # R-SEG-9: qué campos cambiaron, nunca sus valores.
            self.bitacora.registrar(
                "documento_ddrr_editado",
                "documento_ddrr",
                usuario_id=encargado.id,
                entidad_id=documento.id,
                detalle={"campos": sorted(cambios)},
            )
            self.db.commit()
        except IntegrityError as exc:
            self.db.rollback()
            if _es_numero_duplicado(exc):
                raise DocumentoDdrrDuplicado() from exc
            raise
        self.db.refresh(documento)
        return a_salida(documento)

    def obtener(self, documento_id: uuid.UUID) -> DocumentoDdrrSalida:
        return a_salida(self._obtener(documento_id))

    def listar(
        self, *, buscar: str | None = None, pagina: int = 1, tamano: int = 20
    ) -> tuple[list[DocumentoDdrr], int]:
        texto = buscar.strip() if buscar else None
        return self.repo.listar(buscar=texto or None, limite=tamano, offset=(pagina - 1) * tamano)

    def exportar_pdf(self, documento_id: uuid.UUID, usuario: Usuario) -> tuple[bytes, str]:
        """PDF del formulario y el nombre de archivo sugerido. Queda en la bitácora."""
        documento = a_salida(self._obtener(documento_id))
        return self._exportado(documento, usuario, "pdf", generar_pdf(documento))

    def exportar_json(self, documento_id: uuid.UUID, usuario: Usuario) -> tuple[bytes, str]:
        """JSON del formulario y el nombre de archivo sugerido. Queda en la bitácora."""
        documento = a_salida(self._obtener(documento_id))
        return self._exportado(documento, usuario, "json", generar_json(documento))

    def _exportado(
        self, documento: DocumentoDdrrSalida, usuario: Usuario, formato: str, contenido: bytes
    ) -> tuple[bytes, str]:
        # R-SEG-9: solo el formato, nunca el contenido exportado.
        self.bitacora.registrar(
            "documento_ddrr_exportado",
            "documento_ddrr",
            usuario_id=usuario.id,
            entidad_id=documento.id,
            detalle={"formato": formato},
        )
        self.db.commit()
        return contenido, nombre_archivo(documento, formato)

    def _obtener(self, documento_id: uuid.UUID) -> DocumentoDdrr:
        documento = self.repo.obtener_por_id(documento_id)
        if documento is None:
            raise NoEncontrado("No se encontró el documento DDRR.")
        return documento


def nombre_archivo(documento: DocumentoDdrrSalida, extension: str) -> str:
    """Nombre seguro para descargar: solo caracteres del número de documento."""
    numero = "".join(c if c.isalnum() or c == "-" else "-" for c in documento.numero_documento)
    return f"documento-ddrr-{numero}.{extension}"


# ---------- JSON ----------


def generar_json(d: DocumentoDdrrSalida) -> bytes:
    exportado = DocumentoDdrrExportado(
        id=d.id,
        numero_documento=d.numero_documento,
        numero_tramite=d.numero_tramite,
        fecha_registro=d.fecha_registro,
        inmueble=InmuebleExportado(
            matricula=d.matricula,
            superficie_m2=d.superficie_m2,
            superficie_restante_m2=d.superficie_restante_m2,
            ubicacion=d.ubicacion,
            denominacion=d.denominacion,
        ),
        colindancias=d.colindancias,
        catastro=CatastroExportado(nombre=d.catastro_nombre, propietarios_vigentes=d.propietarios),
        restricciones_vigentes=d.restricciones,
        tramites_pendientes=d.tramites_pendientes,
    )
    # Legible y con acentos tal cual (sin \u00e1).
    texto = json.dumps(exportado.model_dump(mode="json"), ensure_ascii=False, indent=2)
    return texto.encode("utf-8")


# ---------- PDF (PyMuPDF) ----------

_CSS = """
* { font-family: sans-serif; font-size: 10pt; color: #0f172a; }
h1 { font-size: 15pt; margin: 0 0 2pt 0; }
h2 { font-size: 10.5pt; margin: 12pt 0 4pt 0; color: #1e3a5f;
     border-bottom: 1px solid #94a3b8; padding-bottom: 2pt; }
p.sub { font-size: 8.5pt; color: #475569; margin: 0; }
table { width: 100%; border-collapse: collapse; }
td { padding: 3pt 4pt; vertical-align: top; border: 1px solid #cbd5e1; }
td.s { font-size: 10.5pt; font-weight: bold; color: #1e3a5f; border: none;
       border-bottom: 1px solid #94a3b8; padding: 12pt 0 2pt 0; }
td.e { background-color: #f1f5f9; font-weight: bold; font-size: 9pt; }
td.reservado { height: 70pt; width: 34%; text-align: center; vertical-align: middle;
               color: #94a3b8; font-size: 8pt; border: 1px dashed #64748b; }
ol { margin: 0; padding-left: 14pt; }
p.vacio { color: #64748b; font-style: italic; margin: 0; }
p.pie { font-size: 7.5pt; color: #64748b; margin-top: 14pt; }
"""


def _metros(valor: Decimal) -> str:
    return f"{valor:,.2f} m²".replace(",", " ")


def _filas(pares: list[tuple[str, str]]) -> str:
    return "".join(f'<tr><td class="e">{escape(e)}</td><td>{escape(v)}</td></tr>' for e, v in pares)


def _seccion(titulo: str) -> str:
    """Fila de título dentro de la tabla: así todas las etiquetas tienen el mismo
    ancho (el motor HTML de PyMuPDF ajusta cada tabla a su contenido)."""
    return f'<tr><td class="s" colspan="2">{escape(titulo)}</td></tr>'


def _lista(valores: list[str], vacio: str) -> str:
    if not valores:
        return f'<p class="vacio">{escape(vacio)}</p>'
    return "<ol>" + "".join(f"<li>{escape(v)}</li>" for v in valores) + "</ol>"


def _html(d: DocumentoDdrrSalida) -> str:
    fecha = d.fecha_registro.astimezone(UTC).strftime("%Y-%m-%d %H:%M UTC")
    cabecera = _filas([("Documento Nro.", d.numero_documento), ("Trámite Nro.", d.numero_tramite)])
    datos = "".join(
        [
            _seccion("Inmueble"),
            _filas(
                [
                    ("Matrícula Nro.", d.matricula),
                    ("Superficie", _metros(d.superficie_m2)),
                    ("Superficie restante", _metros(d.superficie_restante_m2)),
                    ("Ubicación", d.ubicacion),
                    ("Denominación", d.denominacion),
                ]
            ),
            _seccion("Colindancias"),
            _filas(
                [
                    ("Norte", d.colindancias.norte),
                    ("Sur", d.colindancias.sur),
                    ("Este", d.colindancias.este),
                    ("Oeste", d.colindancias.oeste),
                ]
            ),
            _seccion("Catastro"),
            _filas([("Nombre", d.catastro_nombre)]),
        ]
    )
    return f"""
<h1>Derechos Reales — Registro de inmueble</h1>
<p class="sub">Registrado el {fecha}</p>
<h2>Cabecera</h2>
<table><tr>
  <td style="padding:0;border:none"><table>{cabecera}</table></td>
  <td class="reservado">Recuadro reservado</td>
</tr></table>
<table>{datos}</table>
<h2>Propietarios vigentes</h2>
{_lista(d.propietarios, "Sin propietarios.")}
<h2>Restricciones vigentes</h2>
{_lista(d.restricciones, "Sin restricciones vigentes.")}
<h2>Trámites pendientes</h2>
{_lista(d.tramites_pendientes, "Sin trámites pendientes.")}
<p class="pie">Documento generado por la Plataforma DDRR–Catastro. Id {d.id}</p>
"""


def generar_pdf(documento: DocumentoDdrrSalida) -> bytes:
    """Formulario en A4, en una o más páginas según el largo de las listas."""
    salida = io.BytesIO()
    pagina = pymupdf.paper_rect("a4")
    area = pagina + (42, 42, -42, -42)
    historia = pymupdf.Story(html=_html(documento), user_css=_CSS)
    escritor = pymupdf.DocumentWriter(salida)
    hay_mas = True
    while hay_mas:
        lienzo = escritor.begin_page(pagina)
        hay_mas, _ = historia.place(area)
        historia.draw(lienzo)
        escritor.end_page()
    escritor.close()
    return salida.getvalue()
