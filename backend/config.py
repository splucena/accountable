"""Settings read from the environment and `.env` (R69, R71).

A real environment variable wins over `.env`. In test mode `DATABASE_URL`,
`SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` are ignored, so test mode can't
reach Supabase whatever `.env` holds.
"""

import os
from pathlib import Path

from dotenv import dotenv_values

ROOT = Path(__file__).resolve().parent.parent
ENV_FILE = ROOT / ".env"

REQUIRED = ("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY")


def _setting(name: str) -> str | None:
    value = os.environ.get(name)
    if not value and ENV_FILE.exists():
        value = dotenv_values(ENV_FILE).get(name)
    return value or None


def db_path() -> Path:
    """The SQLite file for test mode. `ACCOUNTABLE_DB` overrides `data/accountable.db`."""
    value = os.environ.get("ACCOUNTABLE_DB")
    return Path(value) if value else ROOT / "data" / "accountable.db"


def test_mode() -> bool:
    """`ACCOUNTABLE_TEST=1` turns on test mode: a SQLite file and the test sign-in (R57)."""
    return os.environ.get("ACCOUNTABLE_TEST") == "1"


def on_render() -> bool:
    return bool(os.environ.get("RENDER"))


def port() -> int:
    return int(os.environ.get("PORT") or 8000)


def fixed_today() -> str | None:
    """`ACCOUNTABLE_TODAY=YYYY-MM-DD` fixes "today", for tests."""
    return os.environ.get("ACCOUNTABLE_TODAY") or None


def supabase_url() -> str | None:
    return None if test_mode() else _setting("SUPABASE_URL")


def publishable_key() -> str | None:
    return None if test_mode() else _setting("SUPABASE_PUBLISHABLE_KEY")


def database_url() -> str:
    """The SQLAlchemy URL: the test SQLite file, or Supabase's Postgres through psycopg."""
    if test_mode():
        return f"sqlite:///{db_path().as_posix()}"
    url = _setting("DATABASE_URL") or ""
    for prefix in ("postgresql://", "postgres://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url.removeprefix(prefix)
    return url


def missing_settings() -> list[str]:
    """The names of the settings that are needed and not set. None in test mode."""
    if test_mode():
        return []
    return [name for name in REQUIRED if not _setting(name)]


def frontend_dist() -> Path:
    return ROOT / "frontend" / "dist"


class StartupError(RuntimeError):
    """The backend can't start, and the message says why."""


def check_settings() -> None:
    """Refuse to start without its settings, or in test mode on Render (R69, R57)."""
    if test_mode() and on_render():
        raise StartupError("Test mode must never be on in production (RENDER is set).")
    missing = missing_settings()
    if missing:
        raise StartupError(
            "Accountable can't start. These settings are missing: "
            + ", ".join(missing)
            + ". Add them to your settings file (see the example file) or to Render."
        )
