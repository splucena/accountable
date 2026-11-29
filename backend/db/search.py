"""The top bar's search: organizations, contacts and deals by part of their name (R59, R60)."""

from sqlalchemy import ColumnElement, Connection, case, select

from backend.db.common import like_pattern
from backend.db.functions import unicode_lower
from backend.db.schema import contacts, deals
from backend.db.schema import organizations as o

LIMIT = 5
ESCAPE = "\\"


def _matches(name: ColumnElement, text: str):
    """The rows whose name contains `text`, in any case and with accents folded the same way."""
    folded = unicode_lower(name)
    contains = like_pattern(text.lower())
    starts = contains.removeprefix("%")
    rank = case((folded.like(starts, escape=ESCAPE), 0), else_=1)
    return folded.like(contains, escape=ESCAPE), rank, folded


def search(conn: Connection, q: str) -> dict[str, list[dict]]:
    """Up to 5 of each kind. Names that start with the text come first, then alphabetical."""
    text = q.strip()
    if not text:
        return {"organizations": [], "contacts": [], "deals": []}

    where, rank, folded = _matches(o.c.name, text)
    found_organizations = conn.execute(
        select(o.c.id, o.c.name)
        .where(where)
        .order_by(rank, folded, o.c.id)
        .limit(LIMIT)
    ).mappings()

    where, rank, folded = _matches(contacts.c.name, text)
    found_contacts = conn.execute(
        select(contacts.c.id, contacts.c.name, o.c.name.label("organization_name"))
        .select_from(contacts.outerjoin(o, contacts.c.organization_id == o.c.id))
        .where(where)
        .order_by(rank, folded, contacts.c.id)
        .limit(LIMIT)
    ).mappings()

    where, rank, folded = _matches(deals.c.name, text)
    found_deals = conn.execute(
        select(deals.c.id, deals.c.name, o.c.name.label("organization_name"))
        .select_from(deals.outerjoin(o, deals.c.organization_id == o.c.id))
        .where(where)
        .order_by(rank, folded, deals.c.id)
        .limit(LIMIT)
    ).mappings()

    return {
        "organizations": [dict(r) for r in found_organizations],
        "contacts": [dict(r) for r in found_contacts],
        "deals": [dict(r) for r in found_deals],
    }
