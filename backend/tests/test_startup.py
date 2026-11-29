"""Starting up applies the migrations and fills a new database, once (R4, R68)."""

import shutil
from pathlib import Path

import pytest
from sqlalchemy import Column, Integer, MetaData, Table, func, inspect, select

from backend.db import engine as db_engine
from backend.db import migrate
from backend.db.schema import activities, deals, organizations, users
from backend.main import start_database

REAL_MIGRATIONS = Path(migrate.__file__).resolve().parent.parent / "migrations"


@pytest.fixture
def test_mode_file(tmp_path, monkeypatch):
    path = tmp_path / "start.db"
    monkeypatch.setenv("ACCOUNTABLE_TEST", "1")
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))
    yield path
    try:
        db_engine.get_engine().dispose()
    except RuntimeError:
        pass
    db_engine.set_engine(None)


def count(engine, table) -> int:
    with engine.connect() as conn:
        return conn.execute(select(func.count()).select_from(table)).scalar_one()


def test_a_database_with_no_tables_gets_tables_then_the_sample_data(test_mode_file):
    assert start_database() is True
    engine = db_engine.get_engine()
    assert {"organizations", "users", "alembic_version"} <= set(
        inspect(engine).get_table_names()
    )
    assert count(engine, deals) == 60
    with engine.connect() as conn:
        assert (
            conn.execute(
                select(func.count()).where(organizations.c.created_by.is_not(None))
            ).scalar_one()
            == 0
        )
    assert count(engine, users) == 0


def test_a_database_with_tables_is_not_filled_again(test_mode_file):
    start_database()
    engine = db_engine.get_engine()
    with engine.begin() as conn:
        conn.execute(activities.delete())
        conn.execute(deals.delete())
    engine.dispose()
    db_engine.set_engine(None)

    assert start_database() is False
    assert count(db_engine.get_engine(), deals) == 0


def test_a_failing_migration_stops_start_up_and_names_it(tmp_path, monkeypatch):
    folder = tmp_path / "migrations"
    (folder / "versions").mkdir(parents=True)
    for name in ("env.py", "script.py.mako"):
        shutil.copy(REAL_MIGRATIONS / name, folder / name)
    (folder / "versions" / "0001_broken.py").write_text(
        'revision = "0001_broken"\ndown_revision = None\n\n\n'
        'def upgrade() -> None:\n    raise RuntimeError("this one is broken")\n'
    )
    monkeypatch.setattr(migrate, "MIGRATIONS", folder)
    engine = db_engine.connect(f"sqlite:///{(tmp_path / 'broken.db').as_posix()}")
    with pytest.raises(migrate.MigrationFailed, match="0001_broken"):
        db_engine.migrate(engine)
    assert not inspect(engine).has_table("organizations")
    engine.dispose()


def test_an_old_database_with_no_users_table_is_refused(tmp_path):
    engine = db_engine.connect(f"sqlite:///{(tmp_path / 'old.db').as_posix()}")
    Table("organizations", MetaData(), Column("id", Integer, primary_key=True)).create(
        engine
    )
    with pytest.raises(migrate.MigrationFailed, match="older version"):
        db_engine.migrate(engine)
    engine.dispose()
