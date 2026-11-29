"""Helpers shared by the query modules: search patterns and paged lists."""

from dataclasses import dataclass
from typing import Any

from sqlalchemy import ColumnElement, Connection, Select, func, or_, select

from backend import clock

PAGE_SIZE = 25
MAX_PAGE_SIZE = 200


@dataclass
class ListParams:
    q: str = ""
    sort: str = ""
    order: str = "asc"
    page: int = 1
    page_size: int = PAGE_SIZE


def like_pattern(q: str) -> str:
    """A case-insensitive `contains` pattern, with LIKE's wildcards escaped."""
    escaped = q.replace("\\", "\\\\").replace("%", r"\%").replace("_", r"\_")
    return f"%{escaped}%"


def matches_any(q: str, *columns: ColumnElement) -> ColumnElement:
    pattern = like_pattern(q.strip())
    return or_(*(col.ilike(pattern, escape="\\") for col in columns))


def paged(
    conn: Connection,
    query: Select,
    sort_columns: dict[str, ColumnElement],
    default_sort: str,
    params: ListParams,
    id_column: ColumnElement,
) -> dict[str, Any]:
    """Run `query` sorted and paged, with the total count of matching rows."""
    total = conn.execute(
        select(func.count()).select_from(query.order_by(None).subquery())
    ).scalar_one()
    sort_key = params.sort if params.sort in sort_columns else default_sort
    column = sort_columns[sort_key]
    descending = params.order == "desc"
    ordered = query.order_by(
        column.desc() if descending else column.asc(),
        id_column.desc() if descending else id_column.asc(),
    )
    page_size = max(1, min(params.page_size, MAX_PAGE_SIZE))
    page = max(1, params.page)
    rows = (
        conn.execute(ordered.limit(page_size).offset((page - 1) * page_size))
        .mappings()
        .all()
    )
    return {
        "items": [dict(r) for r in rows],
        "total": total,
        "page": page,
        "page_size": page_size,
        "sort": sort_key,
        "order": "desc" if descending else "asc",
    }


def stamps(new: bool = True, by: str | None = None) -> dict:
    """The timestamps and the person (R56) for an insert or an update.

    `by` is the person's ID; None means no person, as in the sample data.
    """
    moment = clock.now()
    if new:
        return {
            "created_at": moment,
            "updated_at": moment,
            "created_by": by,
            "updated_by": by,
        }
    return {"updated_at": moment, "updated_by": by}
