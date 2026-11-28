"""Each message in R23, and nothing is saved when a check fails."""

import pytest

from backend.api.models import MESSAGES


def counts(client):
    return {
        kind: client.get(f"/api/{kind}").json()["total"]
        for kind in ("organizations", "contacts", "deals")
    }


def errors(response):
    assert response.status_code == 422
    return response.json()["errors"]


def test_organization_needs_a_name(client):
    before = counts(client)
    assert errors(client.post("/api/organizations", json={"name": "  "})) == {
        "name": "Enter a name."
    }
    assert counts(client) == before


@pytest.mark.parametrize("website", ["not a website", "http://", "company", "a b.com"])
def test_bad_website(client, website):
    assert errors(
        client.post("/api/organizations", json={"name": "Acme", "website": website})
    ) == {"website": "Enter a web address like company.com."}


@pytest.mark.parametrize(
    "website", ["company.com", "www.company.co.uk", "https://company.com/about"]
)
def test_good_website(client, website):
    assert (
        client.post(
            "/api/organizations", json={"name": "Acme", "website": website}
        ).status_code
        == 201
    )


def test_contact_needs_a_name_and_a_good_email(client):
    before = counts(client)
    assert errors(
        client.post("/api/contacts", json={"name": "", "email": "priya@"})
    ) == {
        "name": "Enter a name.",
        "email": "Enter an email address like name@company.com.",
    }
    assert counts(client) == before


def test_contact_status_must_be_known(client):
    assert errors(
        client.post("/api/contacts", json={"name": "Priya", "status": "vip"})
    ) == {"status": "Choose a status."}


def test_deal_checks(client):
    before = counts(client)
    body = {
        "name": "",
        "stage": "new",
        "value": -5,
        "probability": 101,
        "close_date": None,
    }
    assert errors(client.post("/api/deals", json=body)) == {
        "name": "Enter a name.",
        "organization_id": "Choose an organization.",
        "value": "Enter a value of 0 or more.",
        "probability": "Enter a probability from 0 to 100.",
        "close_date": "Enter a close date.",
    }
    assert counts(client) == before


@pytest.mark.parametrize("probability", [-1, 101])
def test_probability_outside_0_to_100(client, make, probability):
    org = make.org()
    body = {
        "name": "Deal",
        "organization_id": org,
        "stage": "new",
        "value": 100,
        "probability": probability,
        "close_date": "2026-12-01",
    }
    assert errors(client.post("/api/deals", json=body)) == {
        "probability": MESSAGES["probability"]
    }


def test_deal_without_an_organization_is_refused_on_edit(client, make):
    """R22: a deal left with no organization asks for one when it's next edited."""
    deal_id = make.deal()
    client.delete(f"/api/organizations/{make.get_deal(deal_id)['organization_id']}")
    body = {
        "name": "Deal",
        "organization_id": None,
        "stage": "new",
        "value": 100,
        "close_date": "2026-12-01",
    }
    assert errors(client.put(f"/api/deals/{deal_id}", json=body)) == {
        "organization_id": "Choose an organization."
    }


def test_values_of_the_wrong_type_get_the_field_message(client, make):
    org = make.org()
    body = {
        "name": "Deal",
        "organization_id": org,
        "stage": "new",
        "value": "lots",
        "close_date": "soon",
    }
    assert errors(client.post("/api/deals", json=body)) == {
        "value": "Enter a value of 0 or more.",
        "close_date": "Enter a close date.",
    }


def test_activity_needs_a_contact_or_deal_and_a_description(client):
    response = client.post(
        "/api/activities",
        json={"type": "call", "description": "", "occurred_at": "2026-11-18T10:00"},
    )
    assert errors(response) == {
        "description": "Enter a description.",
        "contact_id": "Choose a contact or a deal.",
    }


def test_activity_type_must_be_note_call_or_email(client, make):
    contact = make.contact()
    body = {
        "type": "system",
        "description": "Sneaky",
        "occurred_at": "2026-11-18T10:00",
        "contact_id": contact,
    }
    assert errors(client.post("/api/activities", json=body)) == {
        "type": "Choose note, call or email."
    }
    assert make.activities() == []
