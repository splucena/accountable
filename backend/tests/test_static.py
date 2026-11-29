"""The built frontend is served from the same address, with no token (R66)."""

import pytest
from fastapi.testclient import TestClient

from backend.main import create_app


@pytest.fixture
def dist(tmp_path):
    folder = tmp_path / "dist"
    (folder / "assets").mkdir(parents=True)
    (folder / "index.html").write_text("<html>the app</html>")
    (folder / "assets" / "app.js").write_text("console.log('app')")
    (tmp_path / "secret.txt").write_text("not for the web")
    return folder


def test_built_files_are_served_with_no_token(engine, dist):
    with TestClient(create_app(test_mode=True, frontend=dist)) as client:
        assert client.get("/").text == "<html>the app</html>"
        assert client.get("/assets/app.js").text == "console.log('app')"


def test_an_unknown_path_gets_the_page_so_a_refresh_works(engine, dist):
    with TestClient(create_app(test_mode=True, frontend=dist)) as client:
        for path in ("/deals", "/deals/12", "/organizations/3?tab=x"):
            response = client.get(path)
            assert response.status_code == 200
            assert response.text == "<html>the app</html>"


def test_an_unknown_api_path_is_a_json_404_not_the_page(engine, dist):
    with TestClient(create_app(test_mode=True, frontend=dist)) as client:
        response = client.get("/api/nothing-here")
    assert response.status_code == 404
    assert response.headers["content-type"].startswith("application/json")


def test_the_api_still_needs_a_token(engine, dist):
    with TestClient(create_app(test_mode=True, frontend=dist)) as client:
        assert client.get("/api/organizations").status_code == 401


def test_a_path_cannot_climb_out_of_the_folder(engine, dist):
    with TestClient(create_app(test_mode=True, frontend=dist)) as client:
        response = client.get("/..%2Fsecret.txt")
    assert "not for the web" not in response.text


def test_with_no_built_frontend_nothing_is_mounted(engine, tmp_path):
    with TestClient(
        create_app(test_mode=True, frontend=tmp_path / "missing")
    ) as client:
        assert client.get("/").status_code == 404
        assert client.get("/deals").status_code == 404
