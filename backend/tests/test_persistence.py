"""Data survives a restart (R3); a new database is seeded on start, an existing one isn't (R4)."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from backend.db import engine as db_engine
from backend.db import organizations
from backend.db.schema import deals
from backend.main import create_app, start_database
from backend.tests.conftest import auth_headers


def count_deals(engine) -> int:
    with engine.connect() as conn:
        return conn.execute(select(func.count()).select_from(deals)).scalar_one()


@pytest.fixture
def test_mode_file(tmp_path, monkeypatch):
    """Point the app at a SQLite file of its own, as test mode does."""
    path = tmp_path / "accountable.db"
    monkeypatch.setenv("ACCOUNTABLE_TEST", "1")
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))
    yield path
    engine = None
    try:
        engine = db_engine.get_engine()
    except RuntimeError:
        pass
    if engine is not None:
        engine.dispose()
    db_engine.set_engine(None)


def test_data_is_all_there_after_reopening_the_file(tmp_path):
    path = tmp_path / "accountable.db"
    first, _ = db_engine.open_database(path)
    with first.begin() as conn:
        org_id = organizations.insert_organization(
            conn, {"name": "Saltmarsh Brewing Co.", "industry": "Hospitality"}
        )
    first.dispose()

    second, is_new = db_engine.open_database(path)
    with second.connect() as conn:
        org = organizations.get_organization(conn, org_id)
    second.dispose()
    assert not is_new
    assert org is not None
    assert org["name"] == "Saltmarsh Brewing Co."
    assert org["industry"] == "Hospitality"


def test_a_new_database_is_seeded_on_start(test_mode_file):
    assert start_database() is True
    assert count_deals(db_engine.get_engine()) == 60


def test_an_existing_database_is_not_seeded_again(test_mode_file):
    engine, _ = db_engine.open_database(test_mode_file)
    with engine.begin() as conn:
        organizations.insert_organization(conn, {"name": "Only one"})
    engine.dispose()
    assert start_database() is False
    assert count_deals(db_engine.get_engine()) == 0


def test_the_app_opens_the_configured_file_on_start(test_mode_file):
    with TestClient(create_app(), headers=auth_headers()) as client:
        assert client.get("/api/health").status_code == 200
    assert test_mode_file.exists()
