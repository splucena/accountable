"""Follow-up states and late deals, worked out only by the backend (Concern 12)."""

from datetime import date, timedelta

from backend.domain.stages import is_open

UPCOMING_DAYS = 7


def follow_up_state(follow_up_date: date | None, done: bool, today: date) -> str | None:
    """`overdue`, `today`, `upcoming` (next 7 days), `later` or `done`; None with no follow-up (R29)."""
    if follow_up_date is None:
        return None
    if done:
        return "done"
    if follow_up_date < today:
        return "overdue"
    if follow_up_date == today:
        return "today"
    if follow_up_date <= today + timedelta(days=UPCOMING_DAYS):
        return "upcoming"
    return "later"


def is_late(stage: str, close_date: date | None, today: date) -> bool:
    """Open and past its close date. Won and Lost are never late (Decision 3)."""
    return close_date is not None and is_open(stage) and close_date < today
