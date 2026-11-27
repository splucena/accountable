"""Settings read from the environment, with defaults that suit `npm run dev`."""

import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def db_path() -> Path:
    """The SQLite file. `ACCOUNTABLE_DB` overrides the default `data/accountable.db`."""
    value = os.environ.get("ACCOUNTABLE_DB")
    return Path(value) if value else ROOT / "data" / "accountable.db"


def test_mode() -> bool:
    """`ACCOUNTABLE_TEST=1` adds the reset endpoint the end-to-end tests use."""
    return os.environ.get("ACCOUNTABLE_TEST") == "1"


def fixed_today() -> str | None:
    """`ACCOUNTABLE_TODAY=YYYY-MM-DD` fixes "today", for tests."""
    return os.environ.get("ACCOUNTABLE_TODAY") or None
