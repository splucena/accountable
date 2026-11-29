"""Queries for activities: timelines, follow-ups and the links to contacts and deals."""

from datetime import date

from sqlalchemy import Connection, delete, insert, select, update

from backend.db.common import stamps
from backend.db.schema import activities as a
from backend.db.schema import contacts, deals

ACTIVITY_COLUMNS = (
    a.c.id,
    a.c.type,
    a.c.description,
    a.c.occurred_at,
    a.c.contact_id,
    contacts.c.name.label("contact_name"),
    a.c.deal_id,
    deals.c.name.label("deal_name"),
    a.c.follow_up_date,
    a.c.follow_up_done,
    a.c.created_at,
    a.c.updated_at,
    a.c.created_by,
    a.c.updated_by,
)

FIELDS = (
    "type",
    "description",
    "occurred_at",
    "contact_id",
    "deal_id",
    "follow_up_date",
    "follow_up_done",
)


def _joined():
    return a.outerjoin(contacts, a.c.contact_id == contacts.c.id).outerjoin(
        deals, a.c.deal_id == deals.c.id
    )


def _select():
    return select(*ACTIVITY_COLUMNS).select_from(_joined())


def timeline(
    conn: Connection, *, contact_id: int | None = None, deal_id: int | None = None
) -> list[dict]:
    """Every activity linked to the record, newest first (R27)."""
    query = _select().order_by(a.c.occurred_at.desc(), a.c.id.desc())
    if contact_id is not None:
        query = query.where(a.c.contact_id == contact_id)
    if deal_id is not None:
        query = query.where(a.c.deal_id == deal_id)
    return [dict(r) for r in conn.execute(query).mappings()]


def recent(conn: Connection, limit: int = 10) -> list[dict]:
    query = _select().order_by(a.c.occurred_at.desc(), a.c.id.desc()).limit(limit)
    return [dict(r) for r in conn.execute(query).mappings()]


def open_follow_ups_until(conn: Connection, last_day: date) -> list[dict]:
    """Open follow-ups due on or before `last_day`, earliest first."""
    query = (
        _select()
        .where(
            a.c.follow_up_date.is_not(None),
            a.c.follow_up_done.is_(False),
            a.c.follow_up_date <= last_day,
        )
        .order_by(a.c.follow_up_date, a.c.occurred_at, a.c.id)
    )
    return [dict(r) for r in conn.execute(query).mappings()]


def get_activity(conn: Connection, activity_id: int) -> dict | None:
    row = conn.execute(_select().where(a.c.id == activity_id)).mappings().first()
    return dict(row) if row else None


def insert_activity(conn: Connection, values: dict, by: str | None = None) -> int:
    data = {k: values.get(k) for k in FIELDS}
    data["follow_up_done"] = bool(data["follow_up_done"])
    query = insert(a).values(**data, **stamps(by=by)).returning(a.c.id)
    return conn.execute(query).scalar_one()


def update_activity(
    conn: Connection, activity_id: int, values: dict, by: str | None = None
) -> None:
    data = {k: values[k] for k in FIELDS if k in values}
    conn.execute(
        update(a)
        .where(a.c.id == activity_id)
        .values(**data, **stamps(new=False, by=by))
    )


def delete_activity(conn: Connection, activity_id: int) -> None:
    conn.execute(delete(a).where(a.c.id == activity_id))


def delete_only_linked_to(
    conn: Connection, *, contact_id: int | None = None, deal_id: int | None = None
) -> None:
    """Delete the activities linked to this record and nothing else (R21)."""
    if contact_id is not None:
        conn.execute(
            delete(a).where(a.c.contact_id == contact_id, a.c.deal_id.is_(None))
        )
    if deal_id is not None:
        conn.execute(delete(a).where(a.c.deal_id == deal_id, a.c.contact_id.is_(None)))


def unlink(
    conn: Connection,
    *,
    contact_id: int | None = None,
    deal_id: int | None = None,
    by: str | None = None,
) -> None:
    """Clear the deleted side of activities that also link to another record (R21)."""
    if contact_id is not None:
        conn.execute(
            update(a)
            .where(a.c.contact_id == contact_id)
            .values(contact_id=None, **stamps(new=False, by=by))
        )
    if deal_id is not None:
        conn.execute(
            update(a)
            .where(a.c.deal_id == deal_id)
            .values(deal_id=None, **stamps(new=False, by=by))
        )
