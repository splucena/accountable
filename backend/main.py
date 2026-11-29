"""The FastAPI app."""

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import Depends, FastAPI, Request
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
    search,
)
from backend.api.models import ValidationFailed, message_for
from backend.auth import AuthError, SigningKeys, current_user
from backend.db import engine as db_engine
from backend.seed import load_sample_data
from backend.static import mount_frontend


def start_database() -> bool:
    """Open the database, bring it up to date, and fill a new one with the sample data.

    Returns whether it was new (R4, R68).
    """
    config.check_settings()
    engine = db_engine.connect(config.database_url())
    is_new = not db_engine.has_tables(engine)
    db_engine.migrate(engine)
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
        start_database()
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


def create_app(
    test_mode: bool | None = None,
    signing_keys: SigningKeys | None = None,
    frontend: Path | None = None,
) -> FastAPI:
    """The app. `frontend` is the folder of built pages to serve, if any (R66)."""
    # No public API documentation: the built pages are the only thing served without a token (R53).
    app = FastAPI(
        title="Accountable",
        lifespan=lifespan,
        docs_url=None,
        redoc_url=None,
        openapi_url=None,
    )
    app.state.test_mode = config.test_mode() if test_mode is None else test_mode
    app.state.signing_keys = signing_keys or SigningKeys()

    @app.exception_handler(AuthError)
    async def not_signed_in(_request: Request, exc: AuthError) -> JSONResponse:
        return JSONResponse(status_code=exc.status_code, content={"error": exc.message})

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

    @app.get("/api/health", dependencies=[Depends(current_user)])
    def health() -> dict:
        return {"status": "ok"}

    # The token is checked here, once, before any route runs (R53).
    needs_token = [Depends(current_user)]
    for module in (
        organizations,
        contacts,
        deals,
        activities,
        lookup,
        pipeline,
        dashboard,
        search,
    ):
        app.include_router(module.router, dependencies=needs_token)

    if app.state.test_mode:
        from backend.api import testing

        # Test sign-in is the one route with no token; reset needs one.
        app.include_router(testing.sign_in_router)
        app.include_router(testing.router, dependencies=needs_token)

    if frontend is not None:
        mount_frontend(app, frontend)

    return app


app = create_app(frontend=config.frontend_dist())
