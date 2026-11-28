"""Create, read, update and delete for each resource, and the record pages (R13 to R16, R27)."""

from datetime import datetime


def test_organization_crud_and_page(client, make):
    created = client.post(
        "/api/organizations",
        json={
            "name": "Saltmarsh Brewing Co.",
            "website": "saltmarsh.com",
            "industry": "Hospitality",
            "notes": "Taproom",
        },
    )
    assert created.status_code == 201
    org = created.json()
    assert (
        org["name"] == "Saltmarsh Brewing Co."
        and org["contacts"] == []
        and org["deals"] == []
    )

    contact = make.contact("Owen Price", organization_id=org["id"])
    make.deal("Brewery app", "proposal", 20_000, org_id=org["id"], contact_id=contact)
    page = client.get(f"/api/organizations/{org['id']}").json()
    assert [c["name"] for c in page["contacts"]] == ["Owen Price"]
    assert [d["name"] for d in page["deals"]] == ["Brewery app"]
    assert page["deals"][0]["contact"] == {"id": contact, "name": "Owen Price"}

    updated = client.put(
        f"/api/organizations/{org['id']}",
        json={"name": "Saltmarsh Brewing", "industry": "Food and drink"},
    )
    assert (
        updated.json()["name"] == "Saltmarsh Brewing"
        and updated.json()["website"] is None
    )

    impact = client.get(f"/api/organizations/{org['id']}/delete-impact").json()
    assert impact == {"name": "Saltmarsh Brewing", "contacts": 1, "deals": 1}
    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204
    assert client.get(f"/api/organizations/{org['id']}").status_code == 404
    assert client.get(f"/api/contacts/{contact}").json()["organization"] is None


def test_contact_crud_and_page(client, make):
    org = make.org()
    created = client.post(
        "/api/contacts",
        json={
            "name": "Priya Raman",
            "email": "priya@halvorsen.com",
            "phone": "555-0101",
            "job_title": "Fleet Manager",
            "organization_id": org,
        },
    )
    assert created.status_code == 201
    contact = created.json()
    assert contact["status"] == "lead"
    assert contact["organization"] == {"id": org, "name": "Halvorsen Logistics"}

    deal = make.deal("Fleet tracking pilot", org_id=org, contact_id=contact["id"])
    make.activity(
        "First call", contact_id=contact["id"], occurred_at=datetime(2026, 11, 10, 9, 0)
    )
    make.activity(
        "Second call",
        contact_id=contact["id"],
        occurred_at=datetime(2026, 11, 16, 9, 0),
    )
    make.activity(
        "Proposal sent",
        contact_id=contact["id"],
        deal_id=deal,
        occurred_at=datetime(2026, 11, 12, 9, 0),
    )
    page = client.get(f"/api/contacts/{contact['id']}").json()
    assert [d["name"] for d in page["deals"]] == ["Fleet tracking pilot"]
    assert [a["description"] for a in page["timeline"]] == [
        "Second call",
        "Proposal sent",
        "First call",
    ]

    updated = client.put(
        f"/api/contacts/{contact['id']}",
        json={"name": "Priya Raman", "status": "qualified", "organization_id": None},
    ).json()
    assert (
        updated["status"] == "qualified"
        and updated["organization"] is None
        and updated["email"] is None
    )

    assert client.get(f"/api/contacts/{contact['id']}/delete-impact").json() == {
        "name": "Priya Raman",
        "deals": 1,
        "activities_deleted": 2,
        "activities_kept": 1,
    }
    assert client.delete(f"/api/contacts/{contact['id']}").status_code == 204
    assert client.get(f"/api/contacts/{contact['id']}").status_code == 404
    assert client.get(f"/api/deals/{deal}").json()["contact"] is None


def test_deal_crud_and_page(client, make):
    org = make.org()
    contact = make.contact(organization_id=org)
    body = {
        "name": "Cold chain sensors",
        "organization_id": org,
        "contact_id": contact,
        "stage": "qualified",
        "value": 36500.5,
        "close_date": "2026-12-22",
    }
    created = client.post("/api/deals", json=body)
    assert created.status_code == 201
    deal = created.json()
    assert deal["probability"] == 25
    assert deal["value"] == 36500.5
    assert deal["expected"] == 9125.13
    assert deal["organization"]["name"] == "Halvorsen Logistics"
    assert deal["contact"]["name"] == "Priya Raman" and deal["contact_initials"] == "PR"
    assert deal["is_late"] is False and deal["timeline"] == []

    updated = client.put(
        f"/api/deals/{deal['id']}", json={**body, "stage": "proposal", "value": 40000}
    ).json()
    assert (
        updated["stage"] == "proposal"
        and updated["probability"] == 50
        and updated["value"] == 40000
    )
    assert [a["description"] for a in updated["timeline"]] == [
        "Moved from Qualified to Proposal"
    ]
    assert updated["timeline"][0]["editable"] is False

    late = client.put(
        f"/api/deals/{deal['id']}",
        json={**body, "stage": "proposal", "close_date": "2026-11-01"},
    ).json()
    assert late["is_late"] is True

    assert client.get(f"/api/deals/{deal['id']}/delete-impact").json() == {
        "name": "Cold chain sensors",
        "activities_deleted": 1,
        "activities_kept": 0,
    }
    assert client.delete(f"/api/deals/{deal['id']}").status_code == 204
    assert client.get(f"/api/deals/{deal['id']}").status_code == 404


def test_missing_records_are_404(client):
    for path in ("organizations", "contacts", "deals"):
        assert client.get(f"/api/{path}/999").status_code == 404
        assert client.delete(f"/api/{path}/999").status_code == 404
    assert client.put("/api/activities/999", json={}).status_code == 404


def test_lookups(client, make):
    halvorsen = make.org("Halvorsen Logistics", industry="Logistics")
    other = make.org("Bluefin Freight")
    main = make.contact("Zoe Main", organization_id=other)
    at_org = make.contact("Yuki Colleague", organization_id=halvorsen)
    make.contact("Amelia Elsewhere")
    assert [
        o["name"] for o in client.get("/api/lookup/organizations?q=halv").json()
    ] == ["Halvorsen Logistics"]
    ordered = client.get(
        f"/api/lookup/contacts?first_id={main}&organization_id={halvorsen}"
    ).json()
    assert [c["id"] for c in ordered][:2] == [main, at_org]
    assert ordered[0]["detail"] == "Bluefin Freight"
    assert [c["name"] for c in client.get("/api/lookup/contacts?q=amel").json()] == [
        "Amelia Elsewhere"
    ]
