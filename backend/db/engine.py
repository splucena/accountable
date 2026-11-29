"""The SQLAlchemy engine (SQLite or Postgres), and the app's current engine."""

from collections.abc import Iterator
from pathlib import Path

from sqlalchemy import Connection, Engine, create_engine, event, inspect

from backend.db import users
from backend.db.functions import SQLITE_NAME, lower_text
from backend.db.schema import metadata

_engine: Engine | None = None


def _prepare_sqlite(dbapi_connection, _record) -> None:
    # SQLite leaves foreign keys off unless each connection turns them on, and its
    # own lower() only folds A to Z (R59).
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()
    dbapi_connection.create_function(SQLITE_NAME, 1, lower_text, deterministic=True)


def _sqlite_engine(path: Path) -> Engine:
    engine = create_engine(f"sqlite:///{Path(path).as_posix()}")
    event.listen(engine, "connect", _prepare_sqlite)
    return engine


def connect(url: str) -> Engine:
    """An engine for a SQLite file (`sqlite:///...`) or a Postgres URL."""
    if url.startswith("sqlite:///"):
        path = Path(url.removeprefix("sqlite:///"))
        path.parent.mkdir(parents=True, exist_ok=True)
        return _sqlite_engine(path)
    # Supabase's pooler in transaction mode can't keep prepared statements.
    return create_engine(
        url,
        pool_pre_ping=True,
        pool_size=3,
        max_overflow=2,
        connect_args={"prepare_threshold": None},
    )


def has_tables(engine: Engine) -> bool:
    """Whether the database already has the app's tables."""
    return inspect(engine).has_table("organizations")


def migrate(engine: Engine) -> None:
    """Apply every migration that hasn't been applied yet (R68)."""
    from backend.db.migrate import run_migrations

    run_migrations(engine)


def open_database(path: Path) -> tuple[Engine, bool]:
    """Open (or create) a SQLite file, with its tables made from the table definitions.

    For the unit tests. Returns the engine and whether the file was new.
    """
    path = Path(path)
    is_new = not path.exists() or path.stat().st_size == 0
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = _sqlite_engine(path)
    metadata.create_all(engine)
    return engine, is_new


def reset_schema(engine: Engine) -> None:
    """Drop and recreate every table, leaving the database empty."""
    metadata.drop_all(engine)
    metadata.create_all(engine)


def set_engine(engine: Engine | None) -> None:
    global _engine
    _engine = engine
    users.directory.clear()


def get_engine() -> Engine:
    if _engine is None:
        raise RuntimeError("The database has not been opened")
    return _engine


def transaction() -> Iterator[Connection]:
    """A FastAPI dependency: one transaction per request."""
    with get_engine().begin() as conn:
        yield conn
