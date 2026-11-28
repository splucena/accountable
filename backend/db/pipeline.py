"""The board's cards and column totals (R32 to R37)."""

from datetime import date

from sqlalchemy import Connection, and_, func, select

from backend.db import deals as deal_queries
from backend.db.schema import deals
from backend.domain.money import expected_cents
from backend.domain.stages import OPEN_STAGES, STAGES

CLOSED_LIMIT = 50


def column_totals(conn: Connection) -> dict[str, dict]:
    """Count, value and the sum of value x probability (in cent-percent) per stage."""
    query = select(
        deals.c.stage,
        func.count(),
        func.coalesce(func.sum(deals.c.value_cents), 0),
        func.coalesce(func.sum(deals.c.value_cents * deals.c.probability), 0),
    ).group_by(deals.c.stage)
    totals = {stage: {"count": 0, "value_cents": 0, "weighted": 0} for stage in STAGES}
    for stage, count, value, weighted in conn.execute(query):
        totals[stage] = {
            "count": count,
            "value_cents": int(value),
            "weighted": int(weighted),
        }
    return totals


def weighted_to_cents(weighted: int) -> int:
    """Sum of value_cents x probability, back to cents (`expected_cents` with probability 1)."""
    return expected_cents(weighted, 1)


def late_count(conn: Connection, today: date) -> int:
    return conn.execute(
        select(func.count()).where(deal_queries.late_condition(today))
    ).scalar_one()


def cards(conn: Connection, stage: str, show_all: bool) -> list[dict]:
    """A column's cards, top first. Won and Lost show the 50 most recently closed (R37)."""
    if stage in OPEN_STAGES or show_all:
        return deal_queries.deals_where(conn, deals.c.stage == stage)
    recent = (
        select(deals.c.id)
        .where(deals.c.stage == stage)
        .order_by(deals.c.closed_at.desc().nulls_last(), deals.c.id.desc())
        .limit(CLOSED_LIMIT)
    )
    return deal_queries.deals_where(
        conn, and_(deals.c.stage == stage, deals.c.id.in_(recent))
    )
