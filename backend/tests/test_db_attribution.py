"""The queries record who added and who last changed each record (R56)."""

from datetime import date, datetime

import pytest

from backend.db import activities, contacts, deals, organizations
from backend.db import users as user_queries
from backend.db.common import ListParams
from backend.db.schema import deals as deals_table
from backend.db.users import Person

ALICE = Person(id="alice-id", email="alice@example.com")
BOB = Person(id="bob-id", email="bob@example.com")


@pytest.fixture(autouse=True)
def people(engine):
    with engine.begin() as conn:
        user_queries.add_person(conn, ALICE)
        user_queries.add_person(conn, BOB)


def deal_values(org_id: int) -> dict:
    return {
        "name": "Pilot",
        "organization_id": org_id,
        "contact_id": None,
        "stage": "new",
        "value_cents": 100,
        "probability": 10,
        "close_date": date(2030, 1, 1),
        "position": 1000,
        "furthest_stage": "new",
        "lost_from_stage": None,
        "closed_at": None,
    }


def activity_values() -> dict:
    return {
        "type": "note",
        "description": "Spoke",
        "occurred_at": datetime(2026, 11, 17, 10, 0),
    }


def add(conn, kind: str, by: str | None) -> int:
    if kind == "organization":
        return organizations.insert_organization(conn, {"name": "Acme"}, by=by)
    if kind == "contact":
        return contacts.insert_contact(conn, {"name": "Priya"}, by=by)
    org_id = organizations.insert_organization(conn, {"name": "Acme"}, by=by)
    if kind == "deal":
        return deals.insert_deal(conn, deal_values(org_id), by=by)
    return activities.insert_activity(conn, activity_values(), by=by)


def change(conn, kind: str, record_id: int, by: str | None) -> None:
    if kind == "organization":
        organizations.update_organization(conn, record_id, {"name": "Acme 2"}, by=by)
    elif kind == "contact":
        contacts.update_contact(conn, record_id, {"name": "Priya R"}, by=by)
    elif kind == "deal":
        deals.update_deal(conn, record_id, {"name": "Pilot 2"}, by=by)
    else:
        activities.update_activity(conn, record_id, {"description": "Again"}, by=by)


def read(conn, kind: str, record_id: int) -> dict:
    getters = {
        "organization": organizations.get_organization,
        "contact": contacts.get_contact,
        "deal": deals.get_deal,
        "activity": activities.get_activity,
    }
    record = getters[kind](conn, record_id)
    assert record is not None
    return record


@pytest.mark.parametrize("kind", ["organization", "contact", "deal", "activity"])
def test_insert_sets_both_and_update_keeps_the_first(engine, kind):
    with engine.begin() as conn:
        record_id = add(conn, kind, ALICE.id)
        added = read(conn, kind, record_id)
        change(conn, kind, record_id, BOB.id)
        changed = read(conn, kind, record_id)
    assert (added["created_by"], added["updated_by"]) == (ALICE.id, ALICE.id)
    assert (changed["created_by"], changed["updated_by"]) == (ALICE.id, BOB.id)


@pytest.mark.parametrize("kind", ["organization", "contact", "deal", "activity"])
def test_no_person_leaves_both_empty(engine, kind):
    with engine.begin() as conn:
        record = read(conn, kind, add(conn, kind, None))
    assert record["created_by"] is None and record["updated_by"] is None


def test_every_select_that_feeds_a_response_returns_them(engine):
    with engine.begin() as conn:
        org_id = organizations.insert_organization(conn, {"name": "Acme"}, by=ALICE.id)
        contact_id = contacts.insert_contact(
            conn, {"name": "Priya", "organization_id": org_id}, by=ALICE.id
        )
        deal_id = deals.insert_deal(conn, deal_values(org_id), by=ALICE.id)
        activities.insert_activity(
            conn,
            {**activity_values(), "contact_id": contact_id, "deal_id": deal_id},
            by=BOB.id,
        )
        params = ListParams()
        today = date(2026, 11, 18)
        lists: dict[str, list[dict]] = {
            "list_organizations": organizations.list_organizations(conn, params)[
                "items"
            ],
            "list_contacts": contacts.list_contacts(conn, params)["items"],
            "contacts_of_organization": contacts.contacts_of_organization(conn, org_id),
            "list_deals": deals.list_deals(conn, params, today)["items"],
            "deals_where": deals.deals_where(conn, deals_table.c.id == deal_id),
            "timeline": activities.timeline(conn, contact_id=contact_id),
            "recent": activities.recent(conn),
        }
    wanted = {"created_by", "updated_by", "created_at", "updated_at"}
    for name, items in lists.items():
        assert items, name
        for item in items:
            assert wanted <= set(item), name
    assert lists["timeline"][0]["created_by"] == BOB.id
