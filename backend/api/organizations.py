from fastapi import APIRouter, Response

from backend import clock
from backend.api.common import Conn, CurrentUser, Params, not_found
from backend.api.models import OrganizationIn, contact_out, deal_out, organization_out
from backend.db import contacts, deals, organizations
from backend.db.schema import deals as deals_table
from backend.services import deletes

router = APIRouter(prefix="/api/organizations", tags=["organizations"])


def _read(conn, org_id: int) -> dict:
    org = organizations.get_organization(conn, org_id)
    if org is None:
        raise not_found("organization")
    today = clock.today()
    return {
        **organization_out(org),
        "contacts": [
            contact_out(
                {**c, "organization_id": org_id, "organization_name": org["name"]}
            )
            for c in contacts.contacts_of_organization(conn, org_id)
        ],
        "deals": [
            deal_out(d, today)
            for d in deals.deals_where(conn, deals_table.c.organization_id == org_id)
        ],
    }


@router.get("")
def list_organizations(conn: Conn, params: Params) -> dict:
    result = organizations.list_organizations(conn, params)
    result["items"] = [organization_out(row) for row in result["items"]]
    return result


@router.post("", status_code=201)
def create_organization(conn: Conn, user: CurrentUser, body: OrganizationIn) -> dict:
    org_id = organizations.insert_organization(conn, body.check(conn), by=user.id)
    return _read(conn, org_id)


@router.get("/{org_id}")
def read_organization(conn: Conn, org_id: int) -> dict:
    return _read(conn, org_id)


@router.put("/{org_id}")
def update_organization(
    conn: Conn, user: CurrentUser, org_id: int, body: OrganizationIn
) -> dict:
    if not organizations.exists(conn, org_id):
        raise not_found("organization")
    organizations.update_organization(conn, org_id, body.check(conn), by=user.id)
    return _read(conn, org_id)


@router.get("/{org_id}/delete-impact")
def organization_delete_impact(conn: Conn, org_id: int) -> dict:
    org = organizations.get_organization(conn, org_id)
    if org is None:
        raise not_found("organization")
    return {"name": org["name"], **organizations.delete_impact(conn, org_id)}


@router.delete("/{org_id}", status_code=204)
def delete_organization(conn: Conn, user: CurrentUser, org_id: int) -> Response:
    if not organizations.exists(conn, org_id):
        raise not_found("organization")
    deletes.delete_organization(conn, org_id, by=user.id)
    return Response(status_code=204)
