"""Queries for deals."""

from datetime import date

from sqlalchemy import (
    Connection,
    and_,
    case,
    delete,
    func,
    insert,
    not_,
    select,
    update,
)

from backend.db.common import ListParams, matches_any, paged, stamps
from backend.db.schema import activities, contacts
from backend.db.schema import deals as d
from backend.db.schema import organizations as o
from backend.domain.stages import OPEN_STAGES, STAGES

STAGE_ORDER = case({s: i for i, s in enumerate(STAGES)}, value=d.c.stage, else_=99)

DEAL_COLUMNS = (
    d.c.id,
    d.c.name,
    d.c.organization_id,
    o.c.name.label("organization_name"),
    d.c.contact_id,
    contacts.c.name.label("contact_name"),
    d.c.stage,
    d.c.value_cents,
    d.c.probability,
    d.c.close_date,
    d.c.position,
    d.c.furthest_stage,
    d.c.lost_from_stage,
    d.c.closed_at,
    d.c.created_at,
    d.c.updated_at,
    d.c.created_by,
    d.c.updated_by,
)


def _joined():
    return d.outerjoin(o, d.c.organization_id == o.c.id).outerjoin(
        contacts, d.c.contact_id == contacts.c.id
    )


def late_condition(today: date):
    return and_(d.c.stage.in_(OPEN_STAGES), d.c.close_date < today)


def list_deals(
    conn: Connection,
    params: ListParams,
    today: date,
    stage: str | None = None,
    late: bool | None = None,
) -> dict:
    query = select(*DEAL_COLUMNS).select_from(_joined())
    if stage:
        query = query.where(d.c.stage == stage)
    if late is True:
        query = query.where(late_condition(today))
    elif late is False:
        query = query.where(not_(late_condition(today)))
    if params.q.strip():
        query = query.where(matches_any(params.q, d.c.name, o.c.name, contacts.c.name))
    sort_columns = {
        "name": func.lower(d.c.name),
        "organization": func.lower(func.coalesce(o.c.name, "")),
        "contact": func.lower(func.coalesce(contacts.c.name, "")),
        "stage": STAGE_ORDER,
        "value": d.c.value_cents,
        "probability": d.c.probability,
        "close_date": d.c.close_date,
    }
    return paged(conn, query, sort_columns, "close_date", params, d.c.id)


def get_deal(conn: Connection, deal_id: int) -> dict | None:
    row = (
        conn.execute(
            select(*DEAL_COLUMNS).select_from(_joined()).where(d.c.id == deal_id)
        )
        .mappings()
        .first()
    )
    return dict(row) if row else None


def deals_where(conn: Connection, condition) -> list[dict]:
    query = (
        select(*DEAL_COLUMNS)
        .select_from(_joined())
        .where(condition)
        .order_by(STAGE_ORDER, d.c.position, d.c.id)
    )
    return [dict(r) for r in conn.execute(query).mappings()]


def insert_deal(conn: Connection, values: dict, by: str | None = None) -> int:
    query = insert(d).values(**values, **stamps(by=by)).returning(d.c.id)
    return conn.execute(query).scalar_one()


def update_deal(
    conn: Connection, deal_id: int, values: dict, by: str | None = None
) -> None:
    conn.execute(
        update(d).where(d.c.id == deal_id).values(**values, **stamps(new=False, by=by))
    )


def delete_deal(conn: Connection, deal_id: int) -> None:
    conn.execute(delete(d).where(d.c.id == deal_id))


def exists(conn: Connection, deal_id: int) -> bool:
    return conn.execute(select(d.c.id).where(d.c.id == deal_id)).first() is not None


def column_cards(
    conn: Connection, stage: str, exclude_id: int | None = None
) -> list[tuple[int, int]]:
    """(id, position) for every card in a column, top first."""
    query = (
        select(d.c.id, d.c.position)
        .where(d.c.stage == stage)
        .order_by(d.c.position, d.c.id)
    )
    if exclude_id is not None:
        query = query.where(d.c.id != exclude_id)
    return [(r.id, r.position) for r in conn.execute(query)]


def min_position(
    conn: Connection, stage: str, exclude_id: int | None = None
) -> int | None:
    query = select(func.min(d.c.position)).where(d.c.stage == stage)
    if exclude_id is not None:
        query = query.where(d.c.id != exclude_id)
    return conn.execute(query).scalar_one()


def set_position(conn: Connection, deal_id: int, position: int) -> None:
    conn.execute(update(d).where(d.c.id == deal_id).values(position=position))


def delete_impact(conn: Connection, deal_id: int) -> dict:
    return {
        "activities_deleted": conn.execute(
            select(func.count()).where(
                activities.c.deal_id == deal_id, activities.c.contact_id.is_(None)
            )
        ).scalar_one(),
        "activities_kept": conn.execute(
            select(func.count()).where(
                activities.c.deal_id == deal_id, activities.c.contact_id.is_not(None)
            )
        ).scalar_one(),
    }
