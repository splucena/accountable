"""The sample data meets R46 to R48."""

from collections import Counter
from datetime import timedelta

import pytest
from sqlalchemy import create_engine, select

from backend import seed
from backend.db.schema import activities, contacts, deals, organizations
from backend.domain.stages import OPEN_STAGES, STAGES
from backend.services.followups import follow_up_state, is_late
from backend.tests.conftest import TODAY


@pytest.fixture
def data(engine):
    seed.reset(engine, TODAY)
    with engine.connect() as conn:
        return {
            t.name: [
                dict(r) for r in conn.execute(select(t).order_by(t.c.id)).mappings()
            ]
            for t in (organizations, contacts, deals, activities)
        }


def months_back(day):
    return (TODAY.year - day.year) * 12 + TODAY.month - day.month


def test_counts(data):
    assert len(data["organizations"]) == 25
    assert len(data["contacts"]) == 80
    assert len(data["deals"]) == 60
    assert len(data["activities"]) == 200


def test_at_least_six_industries(data):
    assert len({o["industry"] for o in data["organizations"]}) >= 6


def test_every_status_including_contacts_with_no_organization(data):
    assert set(Counter(c["status"] for c in data["contacts"])) == {
        "lead",
        "qualified",
        "customer",
    }
    loners = [c for c in data["contacts"] if c["organization_id"] is None]
    assert loners
    assert {c["status"] for c in loners} == {"lead", "qualified", "customer"}


def test_every_stage(data):
    assert {d["stage"] for d in data["deals"]} == set(STAGES)


def test_won_and_lost_spread_over_twelve_months(data):
    won = [d for d in data["deals"] if d["stage"] == "won"]
    lost = [d for d in data["deals"] if d["stage"] == "lost"]
    assert {months_back(d["close_date"]) for d in won} == set(range(12))
    assert len({months_back(d["close_date"]) for d in lost}) >= 10
    assert all(d["close_date"] <= TODAY for d in won + lost)


def test_open_deals_close_in_the_coming_months_and_some_are_late(data):
    open_deals = [d for d in data["deals"] if d["stage"] in OPEN_STAGES]
    late = [d for d in open_deals if is_late(d["stage"], d["close_date"], TODAY)]
    assert len(late) >= 4
    future = [d for d in open_deals if d["close_date"] > TODAY]
    assert len({months_back(d["close_date"]) for d in future}) >= 3


def test_follow_ups_in_every_state(data):
    states = Counter(
        follow_up_state(a["follow_up_date"], a["follow_up_done"], TODAY)
        for a in data["activities"]
    )
    for state in ("overdue", "today", "upcoming", "later", "done"):
        assert states[state] > 0, state


def test_won_main_contacts_are_customers(data):
    by_id = {c["id"]: c for c in data["contacts"]}
    for deal in data["deals"]:
        if deal["stage"] == "won" and deal["contact_id"]:
            assert by_id[deal["contact_id"]]["status"] == "customer"


def test_every_activity_links_somewhere_and_nothing_is_in_the_future(data):
    for activity in data["activities"]:
        assert activity["contact_id"] or activity["deal_id"]
        assert activity["occurred_at"].date() <= TODAY
        if activity["type"] == "system":
            assert activity["follow_up_date"] is None


def test_no_placeholder_text(data):
    text = " ".join(
        str(v) for rows in data.values() for row in rows for v in row.values()
    ).lower()
    assert "lorem" not in text and "ipsum" not in text and "test" not in text


def test_running_it_twice_gives_the_same_data(engine):
    assert seed.build(TODAY) == seed.build(TODAY)
    assert seed.build(TODAY) != seed.build(TODAY + timedelta(days=1))


def test_sample_rows_have_no_person(data):
    for table in ("organizations", "contacts", "deals", "activities"):
        for row in data[table]:
            assert row["created_by"] is None and row["updated_by"] is None


def test_the_postgres_reset_asks_for_yes_and_does_nothing_without_it(monkeypatch):
    postgres = create_engine("postgresql+psycopg://user:pass@db.example.com/postgres")
    assert seed.confirmed(postgres, "yes") is True
    assert seed.confirmed(postgres, "  YES ") is True
    for answer in ("", "y", "no", "yes please"):
        assert seed.confirmed(postgres, answer) is False

    changed = []
    monkeypatch.setattr(seed.config, "check_settings", lambda: None)
    monkeypatch.setattr(seed, "connect", lambda _url: postgres)
    monkeypatch.setattr(seed, "reset", lambda *_args: changed.append(True))
    monkeypatch.setattr("builtins.input", lambda _prompt: "no")
    seed.main()
    assert changed == []


def test_a_sqlite_file_is_reset_without_asking(engine):
    assert seed.confirmed(engine) is True
