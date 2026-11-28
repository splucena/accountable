"""The FastAPI app."""

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from backend import clock, config
from backend.api import (
    activities,
    contacts,
    dashboard,
    deals,
    lookup,
    organizations,
    pipeline,
)
from backend.api.models import ValidationFailed, message_for
from backend.db import engine as db_engine
from backend.seed import load_sample_data


def start_database(path: Path) -> bool:
    """Open the database file, filling it with the sample data when it's new (R4).

    Returns whether it was new.
    """
    engine, is_new = db_engine.open_database(path)
    if is_new:
        with engine.begin() as conn:
            load_sample_data(conn, clock.today())
    db_engine.set_engine(engine)
    return is_new


@asynccontextmanager
async def lifespan(_app: FastAPI):
    opened_here = False
    try:
        db_engine.get_engine()
    except RuntimeError:
        start_database(config.db_path())
        opened_here = True
    yield
    if opened_here:
        db_engine.get_engine().dispose()
        db_engine.set_engine(None)


def _field_errors(exc: RequestValidationError) -> dict[str, str]:
    errors: dict[str, str] = {}
    for error in exc.errors():
        location = [
            str(part)
            for part in error.get("loc", ())
            if part not in ("body", "query", "path")
        ]
        field = location[0] if location else "request"
        errors.setdefault(field, message_for(field))
    return errors


def create_app(test_mode: bool | None = None) -> FastAPI:
    app = FastAPI(title="Accountable", lifespan=lifespan)

    @app.exception_handler(ValidationFailed)
    async def validation_failed(
        _request: Request, exc: ValidationFailed
    ) -> JSONResponse:
        return JSONResponse(status_code=422, content={"errors": exc.errors})

    @app.exception_handler(RequestValidationError)
    async def request_invalid(
        _request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        return JSONResponse(status_code=422, content={"errors": _field_errors(exc)})

    @app.get("/api/health")
    def health() -> dict:
        return {"status": "ok"}

    for module in (
        organizations,
        contacts,
        deals,
        activities,
        lookup,
        pipeline,
        dashboard,
    ):
        app.include_router(module.router)

    if config.test_mode() if test_mode is None else test_mode:
        from backend.api import testing

        app.include_router(testing.router)

    return app


app = create_app()
