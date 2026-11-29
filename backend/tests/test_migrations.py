"""The migration builds the same database as the table definitions (R68)."""

import pytest
from alembic.runtime.migration import MigrationContext
from sqlalchemy import Column, MetaData, String, Table, create_engine, inspect, select

from backend.db import engine as db_engine
from backend.db.schema import metadata


def describe(engine) -> dict:
    inspector = inspect(engine)
    tables = {}
    for name in sorted(set(inspector.get_table_names()) - {"alembic_version"}):
        tables[name] = {
            "columns": {
                c["name"]: (str(c["type"]), c["nullable"], bool(c["primary_key"]))
                for c in inspector.get_columns(name)
            },
            "foreign_keys": sorted(
                (
                    tuple(f["constrained_columns"]),
                    f["referred_table"],
                    tuple(f["referred_columns"]),
                )
                for f in inspector.get_foreign_keys(name)
            ),
            "indexes": index_names(engine, name),
        }
    return tables


def index_names(engine, table: str) -> list[str]:
    """Every index on the table, the expression ones too (the inspector skips those)."""
    catalog = Table(
        "sqlite_master",
        MetaData(),
        Column("type", String),
        Column("name", String),
        Column("tbl_name", String),
    )
    query = select(catalog.c.name).where(
        catalog.c.type == "index",
        catalog.c.tbl_name == table,
        catalog.c.name.not_like("sqlite_autoindex%"),
    )
    with engine.connect() as conn:
        return sorted(conn.execute(query).scalars())


@pytest.fixture
def migrated(tmp_path):
    engine = db_engine.connect(f"sqlite:///{(tmp_path / 'migrated.db').as_posix()}")
    db_engine.migrate(engine)
    yield engine
    engine.dispose()


@pytest.fixture
def from_definitions(tmp_path):
    engine = create_engine(f"sqlite:///{(tmp_path / 'defined.db').as_posix()}")
    metadata.create_all(engine)
    yield engine
    engine.dispose()


def test_migrating_an_empty_database_matches_the_table_definitions(
    migrated, from_definitions
):
    expected = describe(from_definitions)
    got = describe(migrated)
    assert set(got) == {"users", "organizations", "contacts", "deals", "activities"}
    for table in expected:
        assert got[table] == expected[table], table


def current_version(engine) -> str | None:
    with engine.connect() as conn:
        return MigrationContext.configure(conn).get_current_revision()


def test_a_second_run_changes_nothing(migrated):
    before = describe(migrated)
    assert current_version(migrated) == "0001_initial"
    db_engine.migrate(migrated)
    assert describe(migrated) == before
    assert current_version(migrated) == "0001_initial"
