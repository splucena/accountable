"""The stage-change rules, through the service the board and the form share."""

from datetime import date, timedelta

import pytest

from backend.services import deals as deal_service
from backend.tests.conftest import TODAY


def move(make, deal_id, stage, before_id=None, after_id=None):
    make.run(deal_service.move_deal, deal_id, stage, before_id, after_id)


def save(make, deal_id, **values):
    make.run(deal_service.update_deal, deal_id, values)


def system_entries(make, **link):
    return [a["description"] for a in make.timeline(**link) if a["type"] == "system"]


# R17: probabilities


@pytest.mark.parametrize(
    "stage, probability", [("new", 10), ("proposal", 50), ("won", 100), ("lost", 0)]
)
def test_new_deal_takes_its_stage_probability(make, stage, probability):
    assert make.get_deal(make.deal(stage=stage))["probability"] == probability


def test_hand_set_probability_kept_until_the_stage_changes_by_move(make):
    deal_id = make.deal(stage="proposal")
    save(make, deal_id, probability=40)
    save(make, deal_id, name="Fleet tracking pilot, phase 1")
    assert make.get_deal(deal_id)["probability"] == 40
    move(make, deal_id, "proposal")  # within its own column
    assert make.get_deal(deal_id)["probability"] == 40
    move(make, deal_id, "negotiation")
    assert make.get_deal(deal_id)["probability"] == 75


def test_stage_change_in_the_form_replaces_the_probability(make):
    deal_id = make.deal(stage="proposal")
    save(make, deal_id, probability=40)
    save(make, deal_id, stage="qualified")
    assert make.get_deal(deal_id)["probability"] == 25


def test_probability_typed_with_a_stage_change_is_kept(make):
    """Concern 9: whatever the form holds when it's saved is kept."""
    deal_id = make.deal(stage="proposal")
    save(make, deal_id, stage="negotiation", probability=60)
    assert make.get_deal(deal_id)["probability"] == 60


# R30: stage-change entries


def test_stage_change_writes_moved_from_entry_by_move_and_by_form(make):
    deal_id = make.deal(stage="proposal")
    move(make, deal_id, "negotiation")
    save(make, deal_id, stage="qualified")
    assert system_entries(make, deal_id=deal_id) == [
        "Moved from Negotiation to Qualified",
        "Moved from Proposal to Negotiation",
    ]


def test_no_entry_without_a_stage_change(make):
    deal_id = make.deal(stage="proposal")
    move(make, deal_id, "proposal")
    save(make, deal_id, name="Renamed")
    assert system_entries(make, deal_id=deal_id) == []


# R31: the customer rule


@pytest.mark.parametrize(
    "status, label", [("lead", "Lead"), ("qualified", "Qualified")]
)
@pytest.mark.parametrize("path", ["move", "form"])
def test_won_makes_main_contact_a_customer(make, status, label, path):
    contact_id = make.contact(status=status)
    deal_id = make.deal(
        name="Brand refresh", stage="negotiation", contact_id=contact_id
    )
    if path == "move":
        move(make, deal_id, "won")
    else:
        save(make, deal_id, stage="won")
    assert make.get_contact(contact_id)["status"] == "customer"
    assert system_entries(make, contact_id=contact_id) == [
        f"Status changed from {label} to Customer, after Brand refresh was won"
    ]


def test_won_with_a_customer_already_changes_nothing(make):
    contact_id = make.contact(status="customer")
    deal_id = make.deal(stage="negotiation", contact_id=contact_id)
    move(make, deal_id, "won")
    assert make.get_contact(contact_id)["status"] == "customer"
    assert system_entries(make, contact_id=contact_id) == []


def test_won_with_no_main_contact_changes_no_contact(make):
    contact_id = make.contact(status="lead")
    deal_id = make.deal(stage="negotiation")
    move(make, deal_id, "won")
    assert make.get_contact(contact_id)["status"] == "lead"
    assert [a for a in make.activities() if a["contact_id"]] == []


def test_leaving_won_changes_nothing_back(make):
    contact_id = make.contact(status="lead")
    deal_id = make.deal(stage="negotiation", contact_id=contact_id)
    move(make, deal_id, "won")
    move(make, deal_id, "proposal")
    assert make.get_contact(contact_id)["status"] == "customer"


# Decision 2: close date and closed_at


@pytest.mark.parametrize("stage", ["won", "lost"])
def test_won_or_lost_sets_close_date_to_today_and_closed_at(make, stage):
    deal_id = make.deal(stage="proposal", close_date=TODAY + timedelta(days=40))
    move(make, deal_id, stage)
    deal = make.get_deal(deal_id)
    assert deal["close_date"] == TODAY
    assert deal["closed_at"].date() == TODAY


def test_close_date_left_alone_when_moving_back_to_open(make):
    deal_id = make.deal(stage="proposal")
    move(make, deal_id, "won")
    save(make, deal_id, close_date=date(2026, 11, 10))
    move(make, deal_id, "negotiation")
    assert make.get_deal(deal_id)["close_date"] == date(2026, 11, 10)


def test_close_date_typed_with_the_stage_change_is_kept(make):
    deal_id = make.deal(stage="negotiation")
    save(make, deal_id, stage="won", close_date=date(2026, 11, 12))
    assert make.get_deal(deal_id)["close_date"] == date(2026, 11, 12)


# Decision 1: funnel fields


def test_furthest_stage_only_moves_forward(make):
    deal_id = make.deal(stage="new")
    assert make.get_deal(deal_id)["furthest_stage"] == "new"
    move(make, deal_id, "negotiation")
    assert make.get_deal(deal_id)["furthest_stage"] == "negotiation"
    move(make, deal_id, "qualified")
    assert make.get_deal(deal_id)["furthest_stage"] == "negotiation"
    move(make, deal_id, "lost")
    assert make.get_deal(deal_id)["furthest_stage"] == "negotiation"
    move(make, deal_id, "won")
    assert make.get_deal(deal_id)["furthest_stage"] == "won"


def test_lost_from_stage_set_on_lost_and_cleared_on_leaving(make):
    deal_id = make.deal(stage="proposal")
    move(make, deal_id, "lost")
    assert make.get_deal(deal_id)["lost_from_stage"] == "proposal"
    save(make, deal_id, stage="qualified")
    assert make.get_deal(deal_id)["lost_from_stage"] is None
