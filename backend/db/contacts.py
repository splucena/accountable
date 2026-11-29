"""Queries for contacts."""

from sqlalchemy import Connection, case, delete, func, insert, select, update

from backend.db.common import ListParams, matches_any, paged, stamps
from backend.db.schema import activities, deals
from backend.db.schema import contacts as c
from backend.db.schema import organizations as o

FIELDS = ("name", "email", "phone", "job_title", "organization_id", "status")

STATUS_ORDER = case(
    {"lead": 0, "qualified": 1, "customer": 2}, value=c.c.status, else_=3
)


def list_contacts(
    conn: Connection, params: ListParams, status: str | None = None
) -> dict:
    query = select(
        c.c.id,
        c.c.name,
        c.c.email,
        c.c.phone,
        c.c.job_title,
        c.c.status,
        c.c.organization_id,
        o.c.name.label("organization_name"),
        c.c.created_at,
        c.c.updated_at,
        c.c.created_by,
        c.c.updated_by,
    ).select_from(c.outerjoin(o, c.c.organization_id == o.c.id))
    if status:
        query = query.where(c.c.status == status)
    if params.q.strip():
        query = query.where(
            matches_any(
                params.q, c.c.name, c.c.email, c.c.phone, c.c.job_title, o.c.name
            )
        )
    sort_columns = {
        "name": func.lower(c.c.name),
        "organization": func.lower(func.coalesce(o.c.name, "")),
        "job_title": func.lower(func.coalesce(c.c.job_title, "")),
        "email": func.lower(func.coalesce(c.c.email, "")),
        "phone": func.coalesce(c.c.phone, ""),
        "status": STATUS_ORDER,
    }
    return paged(conn, query, sort_columns, "name", params, c.c.id)


def get_contact(conn: Connection, contact_id: int) -> dict | None:
    row = conn.execute(select(c).where(c.c.id == contact_id)).mappings().first()
    return dict(row) if row else None


def contacts_of_organization(conn: Connection, org_id: int) -> list[dict]:
    query = (
        select(
            c.c.id,
            c.c.name,
            c.c.email,
            c.c.phone,
            c.c.job_title,
            c.c.status,
            c.c.created_at,
            c.c.updated_at,
            c.c.created_by,
            c.c.updated_by,
        )
        .where(c.c.organization_id == org_id)
        .order_by(func.lower(c.c.name), c.c.id)
    )
    return [dict(r) for r in conn.execute(query).mappings()]


def insert_contact(conn: Connection, values: dict, by: str | None = None) -> int:
    data = {k: values.get(k) for k in FIELDS}
    data["status"] = data["status"] or "lead"
    query = insert(c).values(**data, **stamps(by=by)).returning(c.c.id)
    return conn.execute(query).scalar_one()


def update_contact(
    conn: Connection, contact_id: int, values: dict, by: str | None = None
) -> None:
    data = {k: values[k] for k in FIELDS if k in values}
    conn.execute(
        update(c).where(c.c.id == contact_id).values(**data, **stamps(new=False, by=by))
    )


def set_status(
    conn: Connection, contact_id: int, status: str, by: str | None = None
) -> None:
    conn.execute(
        update(c)
        .where(c.c.id == contact_id)
        .values(status=status, **stamps(new=False, by=by))
    )


def delete_contact(conn: Connection, contact_id: int) -> None:
    conn.execute(delete(c).where(c.c.id == contact_id))


def exists(conn: Connection, contact_id: int) -> bool:
    return conn.execute(select(c.c.id).where(c.c.id == contact_id)).first() is not None


def delete_impact(conn: Connection, contact_id: int) -> dict:
    return {
        "deals": conn.execute(
            select(func.count()).where(deals.c.contact_id == contact_id)
        ).scalar_one(),
        "activities_deleted": conn.execute(
            select(func.count()).where(
                activities.c.contact_id == contact_id, activities.c.deal_id.is_(None)
            )
        ).scalar_one(),
        "activities_kept": conn.execute(
            select(func.count()).where(
                activities.c.contact_id == contact_id, activities.c.deal_id.is_not(None)
            )
        ).scalar_one(),
    }


def unlink_deals(conn: Connection, contact_id: int, by: str | None = None) -> None:
    conn.execute(
        update(deals)
        .where(deals.c.contact_id == contact_id)
        .values(contact_id=None, **stamps(new=False, by=by))
    )


def lookup(
    conn: Connection,
    q: str,
    first_id: int | None = None,
    organization_id: int | None = None,
    limit: int = 20,
) -> list[dict]:
    """Contacts for a searchable select (Concern 11).

    `first_id` (such as a deal's main contact) comes first, then contacts at
    `organization_id`, then everyone else, each group by name.
    """
    group = case(
        (c.c.id == (first_id or -1), 0),
        (c.c.organization_id == (organization_id or -1), 1),
        else_=2,
    )
    query = (
        select(
            c.c.id, c.c.name, c.c.organization_id, o.c.name.label("organization_name")
        )
        .select_from(c.outerjoin(o, c.c.organization_id == o.c.id))
        .order_by(group, func.lower(c.c.name), c.c.id)
        .limit(limit)
    )
    if q.strip():
        query = query.where(matches_any(q, c.c.name, o.c.name))
    return [dict(r) for r in conn.execute(query).mappings()]
