"""Every dashboard figure against a small known data set (R38 to R45). Today is 18 November 2026."""

from datetime import date, datetime

import pytest
from sqlalchemy import update

from backend.db.schema import deals
from backend.services import deals as deal_service
from backend.tests.conftest import TODAY


def set_created(make, deal_id, when: date):
    make.run(
        lambda conn: conn.execute(
            update(deals)
            .where(deals.c.id == deal_id)
            .values(created_at=datetime.combine(when, datetime.min.time()))
        )
    )


@pytest.fixture
def known(make):
    org = make.org()
    contact = make.contact()
    ids = {
        # Open: 10k new, 20k qualified (one hand-set at 40%), 40k negotiation running late.
        "new": make.deal("New", "new", 10_000, org_id=org),
        "qualified": make.deal(
            "Qualified", "qualified", 20_000, org_id=org, probability=40
        ),
        "late": make.deal(
            "Late", "negotiation", 40_000, org_id=org, close_date=date(2026, 11, 2)
        ),
        # Won: 2 this month, 1 last month, 1 in December 2025, 1 too old to count.
        "won_now_1": make.deal(
            "Won now 1", "won", 30_000, org_id=org, close_date=date(2026, 11, 3)
        ),
        "won_now_2": make.deal(
            "Won now 2", "won", 5_000, org_id=org, close_date=date(2026, 11, 18)
        ),
        "won_last": make.deal(
            "Won last", "won", 25_000, org_id=org, close_date=date(2026, 10, 31)
        ),
        "won_dec": make.deal(
            "Won December", "won", 7_000, org_id=org, close_date=date(2025, 12, 1)
        ),
        "won_old": make.deal(
            "Won too old", "won", 99_000, org_id=org, close_date=date(2025, 11, 30)
        ),
        "lost": make.deal("Lost", "proposal", 8_000, org_id=org),
    }
    make.run(deal_service.move_deal, ids["lost"], "lost", None, None)
    set_created(make, ids["won_old"], date(2025, 9, 1))
    set_created(
        make, ids["won_dec"], date(2025, 11, 20)
    )  # before the 12-month window starts on 1 Dec 2025
    make.activity("Overdue", contact_id=contact, follow_up_date=date(2026, 11, 17))
    make.activity("Today", contact_id=contact, follow_up_date=TODAY)
    make.activity("In a week", contact_id=contact, follow_up_date=date(2026, 11, 25))
    make.activity("Too far off", contact_id=contact, follow_up_date=date(2026, 11, 26))
    make.activity(
        "Done already",
        contact_id=contact,
        follow_up_date=date(2026, 11, 10),
        follow_up_done=True,
    )
    return ids


def test_summary_figures(client, known):
    figures = client.get("/api/dashboard").json()["figures"]
    assert figures == {
        "open_value": 70000,
        "open_expected": 1000 + 8000 + 30000,
        "open_count": 3,
        "late_count": 1,
        "won_this_month": 35000,
        "won_last_month": 25000,
        "deals_won_this_month": 2,
        "deals_won_last_month": 1,
    }


def test_twelve_months_with_empty_months_as_zero(client, known):
    months = client.get("/api/dashboard").json()["months"]
    assert [m["month"] for m in months] == ["2025-12"] + [
        f"2026-{m:02d}" for m in range(1, 12)
    ]
    assert months[0] == {"month": "2025-12", "revenue": 7000, "deals": 1}
    assert months[-2] == {"month": "2026-10", "revenue": 25000, "deals": 1}
    assert months[-1] == {"month": "2026-11", "revenue": 35000, "deals": 2}
    assert all(m["revenue"] == 0 and m["deals"] == 0 for m in months[1:-2])


def test_pipeline_by_stage(client, known):
    pipeline = client.get("/api/dashboard").json()["pipeline"]
    assert [p["stage"] for p in pipeline] == [
        "new",
        "qualified",
        "proposal",
        "negotiation",
    ]
    assert pipeline[1] == {
        "stage": "qualified",
        "count": 1,
        "value": 20000,
        "expected": 8000,
        "probability": 25,
    }
    assert pipeline[2]["count"] == 0 and pipeline[2]["value"] == 0
    assert pipeline[3]["expected"] == 30000


def test_funnel_and_lost_by_stage(client, known):
    data = client.get("/api/dashboard").json()
    # Created in the window: new 10k, qualified 20k, late 40k, won 30k+5k+25k, lost 8k (from Proposal).
    assert data["funnel"] == [
        {"stage": "new", "value": 138000},
        {"stage": "qualified", "value": 128000},
        {"stage": "proposal", "value": 108000},
        {"stage": "negotiation", "value": 100000},
        {"stage": "won", "value": 60000},
    ]
    assert {item["stage"]: item["value"] for item in data["lost"]} == {
        "new": 0,
        "qualified": 0,
        "proposal": 8000,
        "negotiation": 0,
    }


def test_deal_lost_after_it_was_won_gets_its_own_lost_row(client, make, known):
    make.run(deal_service.move_deal, known["won_now_1"], "lost", None, None)
    lost = {
        item["stage"]: item["value"]
        for item in client.get("/api/dashboard").json()["lost"]
    }
    assert lost == {
        "new": 0,
        "qualified": 0,
        "proposal": 8000,
        "negotiation": 0,
        "won": 30000,
    }


def test_recent_activity_is_the_ten_latest(client, make, known):
    contact = make.contact("Recent Person")
    for day in range(1, 13):
        make.activity(
            f"Day {day}", contact_id=contact, occurred_at=datetime(2026, 11, day, 9, 0)
        )
    recent = client.get("/api/dashboard").json()["recent"]
    # The "Moved to Lost" entry happened today; the follow-up notes were logged yesterday.
    assert [r["description"] for r in recent] == [
        "Moved from Proposal to Lost",
        "Done already",
        "Too far off",
        "In a week",
        "Today",
        "Overdue",
        "Day 12",
        "Day 11",
        "Day 10",
        "Day 9",
    ]
    assert recent[0]["deal"]["name"] == "Lost" and recent[0]["type"] == "system"
    assert recent[1]["contact"]["name"] == "Priya Raman"


def test_follow_up_lists(client, known):
    lanes = client.get("/api/dashboard").json()["follow_ups"]
    assert [f["description"] for f in lanes["overdue"]] == ["Overdue"]
    assert [f["description"] for f in lanes["today"]] == ["Today"]
    assert [f["description"] for f in lanes["upcoming"]] == ["In a week"]


def test_winning_a_deal_and_adding_a_follow_up_change_the_figures(client, make, known):
    before = client.get("/api/dashboard").json()
    client.post(f"/api/deals/{known['late']}/move", json={"stage": "won"})
    client.post(
        "/api/activities",
        json={
            "type": "call",
            "description": "Call back",
            "occurred_at": "2026-11-18T09:00",
            "deal_id": known["new"],
            "follow_up_date": "2026-11-20",
        },
    )
    after = client.get("/api/dashboard").json()
    assert (
        after["figures"]["won_this_month"]
        == before["figures"]["won_this_month"] + 40000
    )
    assert after["figures"]["deals_won_this_month"] == 3
    assert (
        after["figures"]["open_value"] == 30000 and after["figures"]["late_count"] == 0
    )
    assert after["months"][-1]["revenue"] == 75000
    assert after["funnel"][-1]["value"] == 100000
    assert [f["description"] for f in after["follow_ups"]["upcoming"]] == [
        "Call back",
        "In a week",
    ]
    marked = after["follow_ups"]["upcoming"][0]["id"]
    client.post(f"/api/activities/{marked}/done", json={"done": True})
    assert [
        f["description"]
        for f in client.get("/api/dashboard").json()["follow_ups"]["upcoming"]
    ] == ["In a week"]
