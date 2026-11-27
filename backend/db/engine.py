"""The SQLAlchemy engine for the SQLite file, and the app's current engine."""

from collections.abc import Iterator
from pathlib import Path

from sqlalchemy import Connection, Engine, create_engine, event

from backend.db.schema import metadata

_engine: Engine | None = None


def _enable_foreign_keys(dbapi_connection, _record) -> None:
    # SQLite leaves foreign keys off unless each connection turns them on.
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


def open_database(path: Path) -> tuple[Engine, bool]:
    """Open (or create) the database file. Returns the engine and whether it was new."""
    path = Path(path)
    is_new = not path.exists() or path.stat().st_size == 0
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(f"sqlite:///{path.as_posix()}")
    event.listen(engine, "connect", _enable_foreign_keys)
    metadata.create_all(engine)
    return engine, is_new


def reset_schema(engine: Engine) -> None:
    """Drop and recreate every table, leaving the database empty."""
    metadata.drop_all(engine)
    metadata.create_all(engine)


def set_engine(engine: Engine | None) -> None:
    global _engine
    _engine = engine


def get_engine() -> Engine:
    if _engine is None:
        raise RuntimeError("The database has not been opened")
    return _engine


def transaction() -> Iterator[Connection]:
    """A FastAPI dependency: one transaction per request."""
    with get_engine().begin() as conn:
        yield conn
