from logging.config import fileConfig

from geoalchemy2 import alembic_helpers
from sqlalchemy import create_engine, pool

import app.modules.alertas.models  # noqa: F401
import app.modules.auth.models  # noqa: F401
import app.modules.bitacora.models  # noqa: F401
import app.modules.ddrr_catastro.models  # noqa: F401
import app.modules.documentos.models  # noqa: F401
import app.modules.documentos_ddrr.models  # noqa: F401
import app.modules.funcionarios.models  # noqa: F401
import app.modules.modificaciones.models  # noqa: F401
from alembic import context
from app.core.config import get_settings
from app.core.db import Base

config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata

TABLAS_IGNORADAS = {"spatial_ref_sys"}


def include_object(objeto, nombre, tipo, reflejado, comparar_con):
    if tipo == "table" and nombre in TABLAS_IGNORADAS:
        return False
    # GeoAlchemy2 decide sobre sus índices espaciales para no duplicarlos.
    return alembic_helpers.include_object(objeto, nombre, tipo, reflejado, comparar_con)


def run_migrations_offline() -> None:
    url = get_settings().database_url.render_as_string(hide_password=False)
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        include_object=include_object,
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    engine = create_engine(
        get_settings().database_url,
        poolclass=pool.NullPool,
        connect_args={"options": "-csearch_path=public"},
    )
    with engine.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            include_object=include_object,
            compare_type=True,
            process_revision_directives=alembic_helpers.writer,
            render_item=alembic_helpers.render_item,
        )
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
