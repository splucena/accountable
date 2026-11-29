"""Over the API, every change is attributed to the signed-in person (R56)."""

import pytest

from backend import seed
from backend.db import deals as deal_queries
from backend.tests.conftest import TODAY, auth_headers

ALICE = "alice@example.com"
BOB = "bob@example.com"


def as_(email):
    return {"headers": auth_headers(email)}


def deal_body(org_id, **extra):
    return {
        "name": "Fleet pilot",
        "organization_id": org_id,
        "stage": "new",
        "value": 1000,
        "close_date": str(TODAY),
        **extra,
    }


def who(record) -> tuple:
    return record["created_by"], record["updated_by"]


def test_responses_carry_emails_and_the_dates(client):
    created = client.post(
        "/api/organizations", json={"name": "Acme"}, **as_(ALICE)
    ).json()
    assert who(created) == (ALICE, ALICE)
    assert created["created_at"] and created["updated_at"]


@pytest.mark.parametrize(
    ("path", "body"),
    [
        ("/api/organizations", {"name": "Acme"}),
        ("/api/contacts", {"name": "Priya", "status": "lead"}),
    ],
)
def test_create_then_update_on_organizations_and_contacts(client, path, body):
    created = client.post(path, json=body, **as_(ALICE)).json()
    assert who(created) == (ALICE, ALICE)
    changed = client.put(
        f"{path}/{created['id']}", json={**body, "name": "New name"}, **as_(BOB)
    ).json()
    assert who(changed) == (ALICE, BOB)
    assert (
        client.get(f"{path}/{created['id']}", **as_(ALICE)).json()["updated_by"] == BOB
    )


def test_create_then_update_a_deal(client, make):
    org_id = make.org()
    created = client.post("/api/deals", json=deal_body(org_id), **as_(ALICE)).json()
    assert who(created) == (ALICE, ALICE)
    changed = client.put(
        f"/api/deals/{created['id']}",
        json=deal_body(org_id, name="Renamed"),
        **as_(BOB),
    ).json()
    assert who(changed) == (ALICE, BOB)


def test_create_then_update_an_activity(client, make):
    contact_id = make.contact()
    body = {
        "type": "note",
        "description": "Spoke",
        "occurred_at": "2026-11-17T10:00",
        "contact_id": contact_id,
    }
    created = client.post("/api/activities", json=body, **as_(ALICE)).json()
    assert who(created) == (ALICE, ALICE)
    changed = client.put(
        f"/api/activities/{created['id']}",
        json={**body, "description": "More"},
        **as_(BOB),
    ).json()
    assert who(changed) == (ALICE, BOB)


def test_marking_a_follow_up_done_counts_as_a_change(client, make):
    contact_id = make.contact()
    body = {
        "type": "call",
        "description": "Call back",
        "occurred_at": "2026-11-17T10:00",
        "contact_id": contact_id,
        "follow_up_date": "2026-11-20",
    }
    created = client.post("/api/activities", json=body, **as_(ALICE)).json()
    done = client.post(
        f"/api/activities/{created['id']}/done", json={"done": True}, **as_(BOB)
    ).json()
    assert who(done) == (ALICE, BOB)


def test_moving_a_card_and_its_stage_change_entry_are_the_movers(client, make):
    deal_id = make.deal()
    client.post(f"/api/deals/{deal_id}/move", json={"stage": "qualified"}, **as_(BOB))
    deal = client.get(f"/api/deals/{deal_id}", **as_(ALICE)).json()
    assert deal["updated_by"] == BOB
    moved = [e for e in deal["timeline"] if e["description"].startswith("Moved from")]
    assert [who(e) for e in moved] == [(BOB, BOB)]


def test_a_stage_change_from_the_form_is_attributed_too(client, make):
    org_id = make.org()
    deal_id = make.deal(org_id=org_id)
    client.put(
        f"/api/deals/{deal_id}", json=deal_body(org_id, stage="proposal"), **as_(BOB)
    )
    timeline = client.get(f"/api/deals/{deal_id}", **as_(ALICE)).json()["timeline"]
    assert who(timeline[0]) == (BOB, BOB)


def test_the_contact_who_becomes_a_customer_is_changed_by_the_person(client, make):
    org_id = make.org()
    contact_id = make.contact()
    deal_id = make.deal(org_id=org_id, contact_id=contact_id)
    client.post(f"/api/deals/{deal_id}/move", json={"stage": "won"}, **as_(BOB))
    contact = client.get(f"/api/contacts/{contact_id}", **as_(ALICE)).json()
    assert contact["status"] == "customer"
    assert contact["updated_by"] == BOB
    assert contact["created_by"] is None
    assert [who(e) for e in contact["timeline"]] == [(BOB, BOB)]


def test_unlinking_on_an_organizations_delete_is_the_deleters_change(client, make):
    org_id = make.org()
    contact_id = make.contact(organization_id=org_id)
    deal_id = make.deal(org_id=org_id)
    client.post("/api/contacts", json={"name": "x"}, **as_(ALICE))
    assert client.delete(f"/api/organizations/{org_id}", **as_(BOB)).status_code == 204
    assert (
        client.get(f"/api/contacts/{contact_id}", **as_(ALICE)).json()["updated_by"]
        == BOB
    )
    assert client.get(f"/api/deals/{deal_id}", **as_(ALICE)).json()["updated_by"] == BOB


def test_renumbering_a_column_is_not_a_change_to_those_deals(client, make, engine):
    org_id = make.org()
    first, second, moving = (
        client.post(
            "/api/deals", json=deal_body(org_id, name=name), **as_(ALICE)
        ).json()["id"]
        for name in ("A", "B", "C")
    )
    with engine.begin() as conn:  # no gap left between the two cards
        deal_queries.set_position(conn, first, 10)
        deal_queries.set_position(conn, second, 11)
    response = client.post(
        f"/api/deals/{moving}/move",
        json={"stage": "new", "before_id": first, "after_id": second},
        **as_(BOB),
    )
    assert response.status_code == 200
    for deal_id in (first, second):
        assert (
            client.get(f"/api/deals/{deal_id}", **as_(ALICE)).json()["updated_by"]
            == ALICE
        )
    assert client.get(f"/api/deals/{moving}", **as_(ALICE)).json()["updated_by"] == BOB


def test_sample_records_show_null(client, engine):
    seed.reset(engine, TODAY)
    organization = client.get("/api/organizations/1").json()
    assert who(organization) == (None, None)
    deal = client.get("/api/deals/1").json()
    assert who(deal) == (None, None)
    assert all(who(entry) == (None, None) for entry in deal["timeline"])


def test_a_created_by_in_a_request_is_ignored(client):
    created = client.post(
        "/api/organizations",
        json={
            "name": "Acme",
            "created_by": "mallory@example.com",
            "updated_by": "mallory@example.com",
        },
        **as_(ALICE),
    ).json()
    assert who(created) == (ALICE, ALICE)
