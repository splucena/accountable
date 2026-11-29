from fastapi.testclient import TestClient

from backend.main import app
from backend.tests.conftest import auth_headers


def test_health_needs_a_token(client):
    anonymous = TestClient(client.app)
    assert anonymous.get("/api/health").status_code == 401


def test_health_with_a_token(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_the_real_app_needs_a_token_too(engine):
    # The module-level app is not in test mode here, so a test token is no use.
    with TestClient(app) as client:
        assert client.get("/api/health").status_code == 401
        assert client.get("/api/health", headers=auth_headers()).status_code == 401
