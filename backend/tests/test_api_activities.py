"""Logging, editing and deleting activities (R26 to R29)."""

from backend.tests.conftest import TODAY


def log(client, **body):
    payload = {
        "type": "call",
        "description": "Talked through pricing",
        "occurred_at": "2026-11-18T10:30",
        **body,
    }
    response = client.post("/api/activities", json=payload)
    assert response.status_code == 201, response.json()
    return response.json()


def timeline(client, kind, record_id):
    return [
        a["description"]
        for a in client.get(f"/api/{kind}/{record_id}").json()["timeline"]
    ]


def test_log_on_a_contact(client, make):
    contact = make.contact()
    activity = log(
        client, type="note", description="Prefers calls before 10am", contact_id=contact
    )
    assert activity["contact"]["id"] == contact and activity["deal"] is None
    assert activity["editable"] is True and activity["follow_up_state"] is None
    assert timeline(client, "contacts", contact) == ["Prefers calls before 10am"]


def test_log_on_a_deal(client, make):
    deal = make.deal()
    log(client, type="email", description="Sent the proposal", deal_id=deal)
    assert timeline(client, "deals", deal) == ["Sent the proposal"]


def test_activity_on_a_deal_naming_a_contact_shows_in_both_timelines(client, make):
    contact = make.contact()
    deal = make.deal(contact_id=contact)
    log(client, description="Agreed rollout dates", deal_id=deal, contact_id=contact)
    assert timeline(client, "deals", deal) == ["Agreed rollout dates"]
    assert timeline(client, "contacts", contact) == ["Agreed rollout dates"]


def test_timelines_are_newest_first(client, make):
    contact = make.contact()
    log(
        client, description="Middle", contact_id=contact, occurred_at="2026-11-15T09:00"
    )
    log(
        client, description="Newest", contact_id=contact, occurred_at="2026-11-18T09:00"
    )
    log(
        client, description="Oldest", contact_id=contact, occurred_at="2026-11-01T09:00"
    )
    log(
        client,
        description="Later the same day",
        contact_id=contact,
        occurred_at="2026-11-18T15:00",
    )
    assert timeline(client, "contacts", contact) == [
        "Later the same day",
        "Newest",
        "Middle",
        "Oldest",
    ]


def test_follow_up_state_and_marking_done(client, make):
    contact = make.contact()
    activity = log(client, contact_id=contact, follow_up_date=TODAY.isoformat())
    assert activity["follow_up_state"] == "today"
    done = client.post(
        f"/api/activities/{activity['id']}/done", json={"done": True}
    ).json()
    assert done["follow_up_done"] is True and done["follow_up_state"] == "done"
    undone = client.post(
        f"/api/activities/{activity['id']}/done", json={"done": False}
    ).json()
    assert undone["follow_up_state"] == "today"


def test_edit_and_delete(client, make):
    contact = make.contact()
    activity = log(client, contact_id=contact)
    edited = client.put(
        f"/api/activities/{activity['id']}",
        json={
            "type": "email",
            "description": "Sent pricing instead",
            "occurred_at": "2026-11-17T08:00",
            "contact_id": contact,
            "follow_up_date": "2026-11-20",
        },
    ).json()
    assert edited["type"] == "email" and edited["description"] == "Sent pricing instead"
    assert edited["follow_up_state"] == "upcoming"
    assert client.delete(f"/api/activities/{activity['id']}").status_code == 204
    assert timeline(client, "contacts", contact) == []


def test_system_entries_cannot_be_edited_or_deleted(client, make):
    deal = make.deal(stage="proposal")
    client.post(f"/api/deals/{deal}/move", json={"stage": "negotiation"})
    entry = client.get(f"/api/deals/{deal}").json()["timeline"][0]
    assert entry["type"] == "system" and entry["editable"] is False
    body = {
        "type": "note",
        "description": "Changed",
        "occurred_at": "2026-11-18T10:00",
        "deal_id": deal,
    }
    assert client.put(f"/api/activities/{entry['id']}", json=body).status_code == 403
    assert client.delete(f"/api/activities/{entry['id']}").status_code == 403
    assert (
        client.post(
            f"/api/activities/{entry['id']}/done", json={"done": True}
        ).status_code
        == 403
    )
    assert timeline(client, "deals", deal) == ["Moved from Proposal to Negotiation"]
