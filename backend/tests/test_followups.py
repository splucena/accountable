"""Follow-up states (R29) and late deals (Decision 3), around the edges of each."""

from datetime import date, timedelta

import pytest

from backend.services.followups import follow_up_state, is_late

TODAY = date(2026, 11, 18)


@pytest.mark.parametrize(
    "days, state",
    [
        (-30, "overdue"),
        (-1, "overdue"),
        (0, "today"),
        (1, "upcoming"),
        (7, "upcoming"),
        (8, "later"),
        (60, "later"),
    ],
)
def test_follow_up_state(days, state):
    assert follow_up_state(TODAY + timedelta(days=days), False, TODAY) == state


def test_done_follow_ups_are_done_whatever_their_date():
    assert follow_up_state(TODAY - timedelta(days=3), True, TODAY) == "done"
    assert follow_up_state(TODAY, True, TODAY) == "done"


def test_no_follow_up():
    assert follow_up_state(None, False, TODAY) is None


@pytest.mark.parametrize("stage", ["new", "qualified", "proposal", "negotiation"])
def test_open_deal_past_its_close_date_is_late(stage):
    assert is_late(stage, TODAY - timedelta(days=1), TODAY)
    assert not is_late(stage, TODAY, TODAY)
    assert not is_late(stage, TODAY + timedelta(days=1), TODAY)


@pytest.mark.parametrize("stage", ["won", "lost"])
def test_won_and_lost_are_never_late(stage):
    assert not is_late(stage, TODAY - timedelta(days=100), TODAY)
