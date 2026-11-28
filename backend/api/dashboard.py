from fastapi import APIRouter

from backend import clock
from backend.api.common import Conn
from backend.api.models import activity_out
from backend.db import dashboard
from backend.domain.money import to_dollars

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("")
def read_dashboard(conn: Conn) -> dict:
    """All the dashboard's figures in one response (R38 to R45)."""
    today = clock.today()
    figures = dashboard.figures(conn, today)
    funnel, lost = dashboard.funnel(conn, today)
    follow_ups = [activity_out(a, today) for a in dashboard.follow_ups(conn, today)]
    return {
        "today": today,
        "figures": {
            "open_value": to_dollars(figures["open_value_cents"]),
            "open_expected": to_dollars(figures["open_expected_cents"]),
            "open_count": figures["open_count"],
            "late_count": figures["late_count"],
            "won_this_month": to_dollars(figures["won_this_month_cents"]),
            "won_last_month": to_dollars(figures["won_last_month_cents"]),
            "deals_won_this_month": figures["deals_won_this_month"],
            "deals_won_last_month": figures["deals_won_last_month"],
        },
        "months": [
            {
                "month": m["month"],
                "revenue": to_dollars(m["revenue_cents"]),
                "deals": m["deals"],
            }
            for m in dashboard.won_by_month(conn, today)
        ],
        "pipeline": [
            {
                "stage": s["stage"],
                "count": s["count"],
                "value": to_dollars(s["value_cents"]),
                "expected": to_dollars(s["expected_cents"]),
                "probability": s["probability"],
            }
            for s in figures["pipeline"]
        ],
        "funnel": [
            {"stage": f["stage"], "value": to_dollars(f["value_cents"])} for f in funnel
        ],
        "lost": [
            {
                "stage": item["stage"],
                "value": to_dollars(item["value_cents"]),
                "count": item["count"],
            }
            for item in lost
        ],
        "recent": [activity_out(a, today) for a in dashboard.recent_activity(conn)],
        "follow_ups": {
            state: [f for f in follow_ups if f["follow_up_state"] == state]
            for state in ("overdue", "today", "upcoming")
        },
    }
