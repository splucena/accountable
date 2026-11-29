from fastapi import APIRouter, Response

from backend import clock
from backend.api.common import Conn, CurrentUser, Params, not_found
from backend.api.models import ContactIn, activity_out, contact_out, deal_out
from backend.db import activities, contacts, deals, organizations
from backend.db.schema import deals as deals_table
from backend.domain.stages import CONTACT_STATUSES
from backend.services import deletes

router = APIRouter(prefix="/api/contacts", tags=["contacts"])


def _read(conn, contact_id: int) -> dict:
    contact = contacts.get_contact(conn, contact_id)
    if contact is None:
        raise not_found("contact")
    today = clock.today()
    org = (
        organizations.get_organization(conn, contact["organization_id"])
        if contact["organization_id"]
        else None
    )
    return {
        **contact_out({**contact, "organization_name": org["name"] if org else None}),
        "deals": [
            deal_out(d, today)
            for d in deals.deals_where(conn, deals_table.c.contact_id == contact_id)
        ],
        "timeline": [
            activity_out(a, today)
            for a in activities.timeline(conn, contact_id=contact_id)
        ],
    }


@router.get("")
def list_contacts(conn: Conn, params: Params, status: str = "") -> dict:
    result = contacts.list_contacts(
        conn, params, status if status in CONTACT_STATUSES else None
    )
    result["items"] = [contact_out(row) for row in result["items"]]
    return result


@router.post("", status_code=201)
def create_contact(conn: Conn, user: CurrentUser, body: ContactIn) -> dict:
    contact_id = contacts.insert_contact(conn, body.check(conn), by=user.id)
    return _read(conn, contact_id)


@router.get("/{contact_id}")
def read_contact(conn: Conn, contact_id: int) -> dict:
    return _read(conn, contact_id)


@router.put("/{contact_id}")
def update_contact(
    conn: Conn, user: CurrentUser, contact_id: int, body: ContactIn
) -> dict:
    if not contacts.exists(conn, contact_id):
        raise not_found("contact")
    contacts.update_contact(conn, contact_id, body.check(conn), by=user.id)
    return _read(conn, contact_id)


@router.get("/{contact_id}/delete-impact")
def contact_delete_impact(conn: Conn, contact_id: int) -> dict:
    contact = contacts.get_contact(conn, contact_id)
    if contact is None:
        raise not_found("contact")
    return {"name": contact["name"], **contacts.delete_impact(conn, contact_id)}


@router.delete("/{contact_id}", status_code=204)
def delete_contact(conn: Conn, user: CurrentUser, contact_id: int) -> Response:
    if not contacts.exists(conn, contact_id):
        raise not_found("contact")
    deletes.delete_contact(conn, contact_id, by=user.id)
    return Response(status_code=204)
