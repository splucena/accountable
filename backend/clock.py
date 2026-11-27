"""The one place that knows what "today" is (Concern 12).

The backend uses the computer's local date. Tests fix it with `set_today` or
the `ACCOUNTABLE_TODAY` setting. Nothing else calls `date.today()`.
"""

from datetime import date, datetime

from backend import config

_override: date | None = None


def set_today(value: date | None) -> None:
    global _override
    _override = value


def today() -> date:
    if _override is not None:
        return _override
    fixed = config.fixed_today()
    if fixed:
        return date.fromisoformat(fixed)
    return date.today()


def now() -> datetime:
    """The local date and time, to the second, on `today()`'s date."""
    current = datetime.now().replace(microsecond=0)
    return datetime.combine(today(), current.time())
