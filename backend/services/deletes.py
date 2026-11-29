"""Deleting records by the rules in R19 to R21, each in the caller's one transaction.

Links are cleared here rather than by database cascades, so the rules are
explicit and tested.
"""

from sqlalchemy import Connection

from backend.db import activities, contacts, deals, organizations


def delete_organization(conn: Connection, org_id: int, by: str | None = None) -> None:
    """Keep its contacts and deals, with no organization (R19)."""
    organizations.unlink_contacts_and_deals(conn, org_id, by=by)
    organizations.delete_organization(conn, org_id)


def delete_contact(conn: Connection, contact_id: int, by: str | None = None) -> None:
    """Keep its deals with no main contact (R20); delete activities only it has (R21)."""
    contacts.unlink_deals(conn, contact_id, by=by)
    activities.delete_only_linked_to(conn, contact_id=contact_id)
    activities.unlink(conn, contact_id=contact_id, by=by)
    contacts.delete_contact(conn, contact_id)


def delete_deal(conn: Connection, deal_id: int, by: str | None = None) -> None:
    """Delete activities only it has; shared ones stay with their contact (R21)."""
    activities.delete_only_linked_to(conn, deal_id=deal_id)
    activities.unlink(conn, deal_id=deal_id, by=by)
    deals.delete_deal(conn, deal_id)
