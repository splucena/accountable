"""Run the Alembic migrations on an engine, with no `alembic.ini` (R68)."""

from pathlib import Path

from alembic import command
from alembic.config import Config
from alembic.runtime.migration import MigrationContext
from alembic.script import ScriptDirectory
from sqlalchemy import Connection, Engine, inspect

MIGRATIONS = Path(__file__).resolve().parent.parent / "migrations"


class MigrationFailed(RuntimeError):
    """A migration didn't apply; the message names it."""


def _config(connection: Connection, applied: list[str]) -> Config:
    config = Config()
    config.set_main_option("script_location", str(MIGRATIONS))
    config.attributes["connection"] = connection
    config.attributes["applied"] = applied
    return config


def _pending(config: Config, connection: Connection) -> list[str]:
    """The revisions still to apply, oldest first."""
    current = MigrationContext.configure(connection).get_current_revision()
    scripts = ScriptDirectory.from_config(config)
    revisions = scripts.iterate_revisions("head", current or "base")
    return [r.revision for r in reversed(list(revisions))]


def _adopt_unversioned(config: Config, connection: Connection) -> None:
    """A database made straight from the table definitions (`npm run seed`, the unit
    tests) has the current tables and no version; note that it is up to date."""
    tables = inspect(connection).get_table_names()
    if "organizations" not in tables or "alembic_version" in tables:
        return
    if "users" not in tables:
        raise MigrationFailed(
            "This database was made by an older version of Accountable. "
            "Delete it and start again."
        )
    command.stamp(config, "head")


def run_migrations(engine: Engine) -> None:
    applied: list[str] = []
    with engine.begin() as connection:
        config = _config(connection, applied)
        _adopt_unversioned(config, connection)
        pending = _pending(config, connection)
        try:
            command.upgrade(config, "head")
        except Exception as error:
            failed = next((name for name in pending if name not in applied), "unknown")
            raise MigrationFailed(
                f"Migration {failed} failed, so nothing was changed: {error}"
            ) from error
