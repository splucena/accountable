"""Queries for organizations."""

from sqlalchemy import Connection, delete, func, insert, select, update

from backend.db.common import ListParams, matches_any, paged, stamps
from backend.db.schema import contacts, deals
from backend.db.schema import organizations as o

FIELDS = ("name", "website", "industry", "notes")


def _contacts_count():
    return (
        select(func.count())
        .where(contacts.c.organization_id == o.c.id)
        .scalar_subquery()
    )


def _deals_count():
    return (
        select(func.count()).where(deals.c.organization_id == o.c.id).scalar_subquery()
    )


def list_organizations(conn: Connection, params: ListParams) -> dict:
    contacts_count = _contacts_count().label("contacts_count")
    deals_count = _deals_count().label("deals_count")
    query = select(
        o.c.id,
        o.c.name,
        o.c.website,
        o.c.industry,
        o.c.created_at,
        o.c.updated_at,
        o.c.created_by,
        o.c.updated_by,
        contacts_count,
        deals_count,
    )
    if params.q.strip():
        query = query.where(matches_any(params.q, o.c.name, o.c.website, o.c.industry))
    sort_columns = {
        "name": func.lower(o.c.name),
        "industry": func.lower(func.coalesce(o.c.industry, "")),
        "website": func.lower(func.coalesce(o.c.website, "")),
        "contacts_count": _contacts_count(),
        "deals_count": _deals_count(),
    }
    return paged(conn, query, sort_columns, "name", params, o.c.id)


def get_organization(conn: Connection, org_id: int) -> dict | None:
    row = conn.execute(select(o).where(o.c.id == org_id)).mappings().first()
    return dict(row) if row else None


def insert_organization(conn: Connection, values: dict, by: str | None = None) -> int:
    data = {k: values.get(k) for k in FIELDS}
    query = insert(o).values(**data, **stamps(by=by)).returning(o.c.id)
    return conn.execute(query).scalar_one()


def update_organization(
    conn: Connection, org_id: int, values: dict, by: str | None = None
) -> None:
    data = {k: values.get(k) for k in FIELDS}
    conn.execute(
        update(o).where(o.c.id == org_id).values(**data, **stamps(new=False, by=by))
    )


def delete_organization(conn: Connection, org_id: int) -> None:
    conn.execute(delete(o).where(o.c.id == org_id))


def exists(conn: Connection, org_id: int) -> bool:
    return conn.execute(select(o.c.id).where(o.c.id == org_id)).first() is not None


def delete_impact(conn: Connection, org_id: int) -> dict:
    return {
        "contacts": conn.execute(
            select(func.count()).where(contacts.c.organization_id == org_id)
        ).scalar_one(),
        "deals": conn.execute(
            select(func.count()).where(deals.c.organization_id == org_id)
        ).scalar_one(),
    }


def unlink_contacts_and_deals(
    conn: Connection, org_id: int, by: str | None = None
) -> None:
    moment = stamps(new=False, by=by)
    conn.execute(
        update(contacts)
        .where(contacts.c.organization_id == org_id)
        .values(organization_id=None, **moment)
    )
    conn.execute(
        update(deals)
        .where(deals.c.organization_id == org_id)
        .values(organization_id=None, **moment)
    )


def lookup(conn: Connection, q: str, limit: int = 20) -> list[dict]:
    query = (
        select(o.c.id, o.c.name, o.c.industry)
        .order_by(func.lower(o.c.name), o.c.id)
        .limit(limit)
    )
    if q.strip():
        query = query.where(matches_any(q, o.c.name))
    return [dict(r) for r in conn.execute(query).mappings()]
