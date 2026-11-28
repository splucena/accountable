from fastapi import APIRouter

from backend import clock
from backend.api.common import Conn
from backend.api.models import deal_out
from backend.db import pipeline
from backend.domain.money import to_dollars
from backend.domain.stages import LABELS, OPEN_STAGES, STAGES

router = APIRouter(prefix="/api/pipeline", tags=["pipeline"])


@router.get("")
def read_pipeline(conn: Conn, all: bool = False) -> dict:
    """Every column's cards and totals. Won and Lost show 50 cards unless `all=true` (R37)."""
    today = clock.today()
    totals = pipeline.column_totals(conn)
    columns = []
    for stage in STAGES:
        cards = [deal_out(d, today) for d in pipeline.cards(conn, stage, all)]
        column = totals[stage]
        columns.append(
            {
                "stage": stage,
                "label": LABELS[stage],
                "count": column["count"],
                "value": to_dollars(column["value_cents"]),
                "expected": to_dollars(pipeline.weighted_to_cents(column["weighted"])),
                "cards": cards,
                "has_more": len(cards) < column["count"],
            }
        )
    open_columns = [totals[s] for s in OPEN_STAGES]
    return {
        "columns": columns,
        "open": {
            "count": sum(c["count"] for c in open_columns),
            "value": to_dollars(sum(c["value_cents"] for c in open_columns)),
            "expected": to_dollars(
                pipeline.weighted_to_cents(sum(c["weighted"] for c in open_columns))
            ),
            "late_count": pipeline.late_count(conn, today),
        },
    }
