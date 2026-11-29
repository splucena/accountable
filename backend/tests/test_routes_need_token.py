"""Every route under /api refuses a request with no token, so a new route can't be left open (R53)."""

import re

from fastapi.testclient import TestClient

from backend.main import create_app

PUBLIC = {("POST", "/api/test/sign-in")}


def api_routes(app):
    """Every method and path the app documents under /api."""
    for path, methods in app.openapi()["paths"].items():
        if path.startswith("/api"):
            for method in methods:
                yield method.upper(), path


def fill(path: str) -> str:
    return re.sub(r"\{[^}]+\}", "1", path)


def test_every_route_answers_401_without_a_token(engine):
    app = create_app(test_mode=True)
    routes = [r for r in api_routes(app) if r not in PUBLIC]
    assert len(routes) > 25
    with TestClient(app) as anonymous:
        for method, path in routes:
            response = anonymous.request(method, fill(path))
            assert response.status_code == 401, (
                f"{method} {path} answered {response.status_code}"
            )
            assert response.json() == {"error": "Sign in to continue."}


def test_the_test_sign_in_is_the_only_route_that_needs_no_token(engine):
    app = create_app(test_mode=True)
    with TestClient(app) as anonymous:
        response = anonymous.post(
            "/api/test/sign-in", json={"email": "a@b.co", "password": "x"}
        )
    assert response.status_code == 401  # refused for its password, not for its token
    assert PUBLIC <= set(api_routes(app))


def test_outside_test_mode_no_test_route_exists(engine):
    app = create_app(test_mode=False)
    assert not [path for _, path in api_routes(app) if path.startswith("/api/test")]
    with TestClient(app) as anonymous:
        assert anonymous.post("/api/test/reset").status_code == 404
        assert anonymous.post("/api/test/sign-in", json={}).status_code == 404
