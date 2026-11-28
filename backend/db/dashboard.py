"""The dashboard's figures (R38 to R45), worked out from the data each time."""

from datetime import date, timedelta

from sqlalchemy import Connection, and_, select

from backend.db import activities
from backend.db.pipeline import column_totals, late_count, weighted_to_cents
from backend.db.schema import deals
from backend.domain.stages import FUNNEL_STAGES, OPEN_STAGES, PROBABILITY, funnel_rank
from backend.services.followups import UPCOMING_DAYS

MONTHS = 12


def month_start(day: date, months_back: int = 0) -> date:
    index = day.year * 12 + day.month - 1 - months_back
    return date(index // 12, index % 12 + 1, 1)


def won_by_month(conn: Connection, today: date) -> list[dict]:
    """Revenue and deals won per month over the last 12 months, by close date (R39, R40)."""
    first = month_start(today, MONTHS - 1)
    after_last = month_start(today, -1)
    months = [month_start(today, back) for back in range(MONTHS - 1, -1, -1)]
    revenue = dict.fromkeys(months, 0)
    won = dict.fromkeys(months, 0)
    query = select(deals.c.close_date, deals.c.value_cents).where(
        deals.c.stage == "won",
        deals.c.close_date >= first,
        deals.c.close_date < after_last,
    )
    for close_date, value_cents in conn.execute(query):
        month = close_date.replace(day=1)
        revenue[month] += value_cents
        won[month] += 1
    return [
        {"month": m.isoformat()[:7], "revenue_cents": revenue[m], "deals": won[m]}
        for m in months
    ]


def funnel(conn: Connection, today: date) -> tuple[list[dict], list[dict]]:
    """Value reaching each stage, and Lost split by the stage it was lost from (Decision 1).

    Counts deals created in the last 12 months.
    """
    since = month_start(today, MONTHS - 1)
    query = select(
        deals.c.stage,
        deals.c.furthest_stage,
        deals.c.lost_from_stage,
        deals.c.value_cents,
    ).where(deals.c.created_at >= since)
    reached = {stage: 0 for stage in FUNNEL_STAGES}
    # A deal can also be lost after it was won (moved from Won to Lost); it gets its own row.
    lost = {stage: {"value_cents": 0, "count": 0} for stage in (*OPEN_STAGES, "won")}
    for stage, furthest, lost_from, value_cents in conn.execute(query):
        rank = funnel_rank(furthest)
        for funnel_stage in FUNNEL_STAGES:
            if funnel_rank(funnel_stage) <= rank:
                reached[funnel_stage] += value_cents
        if stage == "lost":
            key = lost_from if lost_from in lost else "new"
            lost[key]["value_cents"] += value_cents
            lost[key]["count"] += 1
    rows = [{"stage": s, **lost[s]} for s in OPEN_STAGES]
    if lost["won"]["count"]:
        rows.append({"stage": "won", **lost["won"]})
    return [{"stage": s, "value_cents": reached[s]} for s in FUNNEL_STAGES], rows


def figures(conn: Connection, today: date) -> dict:
    totals = column_totals(conn)
    this_month = month_start(today)
    last_month = month_start(today, 1)

    def won_between(start: date, end: date) -> tuple[int, int]:
        rows = conn.execute(
            select(deals.c.value_cents).where(
                and_(
                    deals.c.stage == "won",
                    deals.c.close_date >= start,
                    deals.c.close_date < end,
                )
            )
        ).all()
        return sum(r.value_cents for r in rows), len(rows)

    won_this, count_this = won_between(this_month, month_start(today, -1))
    won_last, count_last = won_between(last_month, this_month)
    return {
        "open_value_cents": sum(totals[s]["value_cents"] for s in OPEN_STAGES),
        "open_expected_cents": weighted_to_cents(
            sum(totals[s]["weighted"] for s in OPEN_STAGES)
        ),
        "open_count": sum(totals[s]["count"] for s in OPEN_STAGES),
        "late_count": late_count(conn, today),
        "won_this_month_cents": won_this,
        "won_last_month_cents": won_last,
        "deals_won_this_month": count_this,
        "deals_won_last_month": count_last,
        "pipeline": [
            {
                "stage": s,
                "count": totals[s]["count"],
                "value_cents": totals[s]["value_cents"],
                "expected_cents": weighted_to_cents(totals[s]["weighted"]),
                "probability": PROBABILITY[s],
            }
            for s in OPEN_STAGES
        ],
    }


def follow_ups(conn: Connection, today: date) -> list[dict]:
    """Open follow-ups that are overdue, due today or coming up in the next 7 days (R44)."""
    return activities.open_follow_ups_until(conn, today + timedelta(days=UPCOMING_DAYS))


def recent_activity(conn: Connection) -> list[dict]:
    return activities.recent(conn, 10)
