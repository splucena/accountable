"""Data survives a restart (R3); a new database is seeded on start, an existing one isn't (R4)."""

from fastapi.testclient import TestClient
from sqlalchemy import func, select

from backend.db import engine as db_engine
from backend.db import organizations
from backend.db.schema import deals
from backend.main import create_app, start_database


def count_deals(engine) -> int:
    with engine.connect() as conn:
        return conn.execute(select(func.count()).select_from(deals)).scalar_one()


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


def test_a_new_database_is_seeded_on_start(tmp_path):
    path = tmp_path / "new.db"
    try:
        assert start_database(path) is True
        assert count_deals(db_engine.get_engine()) == 60
    finally:
        db_engine.get_engine().dispose()
        db_engine.set_engine(None)


def test_an_existing_database_is_not_seeded_again(tmp_path):
    path = tmp_path / "existing.db"
    engine, _ = db_engine.open_database(path)
    with engine.begin() as conn:
        organizations.insert_organization(conn, {"name": "Only one"})
    engine.dispose()
    try:
        assert start_database(path) is False
        assert count_deals(db_engine.get_engine()) == 0
    finally:
        db_engine.get_engine().dispose()
        db_engine.set_engine(None)


def test_the_app_opens_the_configured_file_on_start(tmp_path, monkeypatch):
    path = tmp_path / "configured.db"
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))
    with TestClient(create_app()) as client:
        assert client.get("/api/health").status_code == 200
    assert path.exists()
