import pytest

from backend.domain import money
from backend.domain.stages import (
    CLOSED_STAGES,
    OPEN_STAGES,
    PROBABILITY,
    STAGES,
    funnel_rank,
    is_closed,
    is_open,
)


@pytest.mark.parametrize(
    "stage, probability",
    [
        ("new", 10),
        ("qualified", 25),
        ("proposal", 50),
        ("negotiation", 75),
        ("won", 100),
        ("lost", 0),
    ],
)
def test_default_probability(stage, probability):
    assert PROBABILITY[stage] == probability


def test_six_stages_in_order():
    assert STAGES == ("new", "qualified", "proposal", "negotiation", "won", "lost")


def test_open_and_closed():
    assert OPEN_STAGES == ("new", "qualified", "proposal", "negotiation")
    assert CLOSED_STAGES == ("won", "lost")
    assert all(is_open(s) and not is_closed(s) for s in OPEN_STAGES)
    assert all(is_closed(s) and not is_open(s) for s in CLOSED_STAGES)


def test_funnel_rank_never_counts_lost():
    assert [funnel_rank(s) for s in STAGES] == [0, 1, 2, 3, 4, -1]


def test_money_in_whole_cents():
    assert money.to_cents(12500) == 1_250_000
    assert money.to_cents(0.1) + money.to_cents(0.2) == money.to_cents(0.3)
    assert money.to_cents("19.995") == 2000
    assert money.to_dollars(1_250_000) == 12500
    assert money.to_dollars(1999) == 19.99
    assert money.expected_cents(1_000_000, 25) == 250_000
    assert money.expected_cents(333, 50) == 167
