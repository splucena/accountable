"""Serving the built frontend from the same address as the API (R66)."""

from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse, JSONResponse, Response


def mount_frontend(app: FastAPI, dist: Path) -> None:
    """Serve `dist` with no token, and `index.html` for any other path outside `/api`.

    Does nothing when the frontend hasn't been built.
    """
    dist = Path(dist).resolve()
    index = dist / "index.html"
    if not index.is_file():
        return

    @app.get("/{path:path}", include_in_schema=False)
    def page(path: str) -> Response:
        if path == "api" or path.startswith("api/"):
            return JSONResponse(status_code=404, content={"detail": "Not found."})
        candidate = (dist / path).resolve()
        if candidate.is_file() and candidate.is_relative_to(dist):
            return FileResponse(candidate)
        return FileResponse(index)
