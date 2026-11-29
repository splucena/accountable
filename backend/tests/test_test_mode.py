"""Test mode never reaches Supabase and never runs in production (R57, R71)."""

import pytest
from fastapi.testclient import TestClient

from backend import config
from backend.config import StartupError, check_settings
from backend.main import create_app, start_database


@pytest.fixture
def bad_settings(monkeypatch, tmp_path):
    monkeypatch.setenv("ACCOUNTABLE_TEST", "1")
    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "t.db"))
    monkeypatch.setenv(
        "DATABASE_URL", "postgresql://nobody:nothing@invalid.invalid/none"
    )
    monkeypatch.setenv("SUPABASE_URL", "https://invalid.invalid")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "not-a-key")


def sign_in(client, email="jane@example.com", password="test-password"):
    return client.post("/api/test/sign-in", json={"email": email, "password": password})


def test_sign_in_accepts_only_the_test_password(client):
    anonymous = TestClient(client.app)
    assert sign_in(anonymous, password="hunter2").status_code == 401
    assert sign_in(anonymous, email="not-an-email").status_code == 401
    good = sign_in(anonymous)
    assert good.status_code == 200
    body = good.json()
    assert body == {
        "access_token": "test:jane@example.com",
        "email": "jane@example.com",
    }
    assert (
        client.get(
            "/api/health", headers={"Authorization": f"Bearer {body['access_token']}"}
        ).status_code
        == 200
    )


def test_test_mode_ignores_the_three_settings(bad_settings):
    assert config.database_url().startswith("sqlite:///")
    assert config.supabase_url() is None
    assert config.publishable_key() is None
    assert config.missing_settings() == []
    start_database()  # would fail to connect if it used DATABASE_URL
    from backend.db import engine as db_engine

    db_engine.get_engine().dispose()
    db_engine.set_engine(None)


def test_the_backend_refuses_to_start_in_test_mode_on_render(bad_settings, monkeypatch):
    monkeypatch.setenv("RENDER", "true")
    with pytest.raises(StartupError, match="production"):
        check_settings()
    with pytest.raises(StartupError), TestClient(create_app()):
        pass


def test_test_routes_exist_only_in_test_mode(engine):
    with (
        TestClient(create_app(test_mode=True)) as on,
        TestClient(create_app(test_mode=False)) as off,
    ):
        assert (
            on.post(
                "/api/test/sign-in",
                json={"email": "a@b.co", "password": "test-password"},
            ).status_code
            == 200
        )
        assert (
            off.post(
                "/api/test/sign-in",
                json={"email": "a@b.co", "password": "test-password"},
            ).status_code
            == 404
        )
