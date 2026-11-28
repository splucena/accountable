"""Short lists for the searchable selects (R25)."""

from fastapi import APIRouter

from backend.api.common import Conn
from backend.db import contacts, organizations

router = APIRouter(prefix="/api/lookup", tags=["lookup"])


@router.get("/organizations")
def lookup_organizations(conn: Conn, q: str = "") -> list[dict]:
    return [
        {"id": o["id"], "name": o["name"], "detail": o["industry"]}
        for o in organizations.lookup(conn, q)
    ]


@router.get("/contacts")
def lookup_contacts(
    conn: Conn,
    q: str = "",
    first_id: int | None = None,
    organization_id: int | None = None,
) -> list[dict]:
    """With `first_id` first and `organization_id`'s contacts next (Concern 11)."""
    rows = contacts.lookup(conn, q, first_id=first_id, organization_id=organization_id)
    return [
        {"id": c["id"], "name": c["name"], "detail": c["organization_name"]}
        for c in rows
    ]
